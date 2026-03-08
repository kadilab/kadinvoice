import { Response, NextFunction } from 'express';
import prisma from '../utils/prisma';
import { AuthRequest } from '../middlewares/auth';
import { NotFoundError, BadRequestError } from '../utils/errors';
import { createAuditLog } from '../middlewares/auditLog';
import { calcLineTotal, calcDocumentTotals, generateNumber } from '../utils/helpers';

export async function getInvoices(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const { page = 1, limit = 10, search, status, sortBy = 'createdAt', sortOrder = 'desc' } = req.query as any;
    const skip = (Number(page) - 1) * Number(limit);

    const where: any = { companyId: req.user!.companyId };
    if (status) where.status = status;
    if (search) {
      where.OR = [
        { number: { contains: search } },
        { client: { name: { contains: search } } },
      ];
    }

    const [invoices, total] = await Promise.all([
      prisma.invoice.findMany({
        where,
        skip,
        take: Number(limit),
        orderBy: { [sortBy]: sortOrder },
        include: {
          client: { select: { id: true, name: true, email: true } },
          _count: { select: { items: true, payments: true } },
        },
      }),
      prisma.invoice.count({ where }),
    ]);

    res.json({
      success: true,
      data: invoices,
      pagination: { page: Number(page), limit: Number(limit), total, totalPages: Math.ceil(total / Number(limit)) },
    });
  } catch (error) {
    next(error);
  }
}

export async function getInvoice(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const invoice = await prisma.invoice.findFirst({
      where: { id: req.params.id, companyId: req.user!.companyId },
      include: {
        client: true,
        company: true,
        items: { include: { product: { select: { id: true, name: true, sku: true } } } },
        payments: { orderBy: { paidAt: 'desc' } },
        quote: { select: { id: true, number: true } },
      },
    });
    if (!invoice) throw new NotFoundError('Facture introuvable');
    res.json({ success: true, data: invoice });
  } catch (error) {
    next(error);
  }
}

export async function createInvoice(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const { clientId, issueDate, dueDate, discount, discountType, notes, terms, items } = req.body;

    // Calculate item totals
    const calculatedItems = items.map((item: any) => {
      const line = calcLineTotal(item.quantity, item.unitPrice, item.taxRate, item.discount);
      return { ...item, total: line.total };
    });

    // Calculate document totals
    const totals = calcDocumentTotals(items, discount || 0, discountType || 'percentage');

    const invoice = await prisma.$transaction(async (tx) => {
      // Generate invoice number inside transaction
      const company = await tx.company.update({
        where: { id: req.user!.companyId },
        data: { invoiceCounter: { increment: 1 } },
      });
      const number = generateNumber(company.invoicePrefix, company.invoiceCounter);

      const inv = await tx.invoice.create({
        data: {
          number,
          clientId,
          companyId: req.user!.companyId,
          issueDate: issueDate ? new Date(issueDate) : new Date(),
          dueDate: dueDate ? new Date(dueDate) : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          discount: totals.discount,
          discountType: discountType || 'percentage',
          subtotal: totals.subtotal,
          taxAmount: totals.taxAmount,
          total: totals.total,
          notes,
          terms,
          items: {
            create: calculatedItems.map((item: any) => ({
              productId: item.productId || null,
              description: item.description,
              quantity: item.quantity,
              unitPrice: item.unitPrice,
              taxRate: item.taxRate,
              discount: item.discount || 0,
              total: item.total,
            })),
          },
        },
        include: {
          client: { select: { id: true, name: true } },
          items: true,
        },
      });

      // Deduct stock (skip SERVICE products)
      for (const item of items) {
        if (item.productId) {
          const product = await tx.product.findUnique({ where: { id: item.productId }, select: { type: true } });
          if (product?.type === 'SERVICE') continue;
          await tx.product.update({
            where: { id: item.productId },
            data: { stock: { decrement: item.quantity } },
          });
          await tx.stockMovement.create({
            data: {
              productId: item.productId,
              type: 'OUT',
              quantity: item.quantity,
              reason: `Facture ${number}`,
              reference: inv.id,
            },
          });
        }
      }

      // Increment client balance (amount owed)
      await tx.client.update({
        where: { id: clientId },
        data: { balance: { increment: totals.total } },
      });

      return inv;
    });

    await createAuditLog({
      action: 'CREATE',
      entity: 'Invoice',
      entityId: invoice.id,
      details: `Facture ${invoice.number} créée pour ${invoice.client.name}`,
      userId: req.user!.id,
      companyId: req.user!.companyId,
      ipAddress: req.ip,
    });

    res.status(201).json({ success: true, data: invoice });
  } catch (error) {
    next(error);
  }
}

export async function updateInvoiceStatus(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const { status } = req.body;
    const existing = await prisma.invoice.findFirst({
      where: { id: req.params.id, companyId: req.user!.companyId },
    });
    if (!existing) throw new NotFoundError('Facture introuvable');

    const invoice = await prisma.invoice.update({
      where: { id: req.params.id },
      data: { status },
    });

    await createAuditLog({
      action: 'UPDATE_STATUS',
      entity: 'Invoice',
      entityId: invoice.id,
      details: `Statut de la facture ${invoice.number} changé en ${status}`,
      userId: req.user!.id,
      companyId: req.user!.companyId,
      ipAddress: req.ip,
    });

    res.json({ success: true, data: invoice });
  } catch (error) {
    next(error);
  }
}

export async function addPayment(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const invoice = await prisma.invoice.findFirst({
      where: { id: req.params.id, companyId: req.user!.companyId },
    });
    if (!invoice) throw new NotFoundError('Facture introuvable');
    if (['CANCELLED', 'DRAFT'].includes(invoice.status)) throw new BadRequestError('Impossible d\'ajouter un paiement à une facture brouillon ou annulée');

    const { amount, method, reference, notes, paidAt } = req.body;

    const newPaidAmount = invoice.paidAmount + amount;
    if (newPaidAmount > invoice.total) {
      throw new BadRequestError('Le montant du paiement dépasse le montant total de la facture');
    }

    const payment = await prisma.$transaction(async (tx) => {
      const pay = await tx.payment.create({
        data: {
          invoiceId: invoice.id,
          amount,
          method: method || 'cash',
          reference,
          notes,
          paidAt: paidAt ? new Date(paidAt) : new Date(),
        },
      });

      const newStatus = newPaidAmount >= invoice.total ? 'PAID' : invoice.status;

      await tx.invoice.update({
        where: { id: invoice.id },
        data: {
          paidAmount: newPaidAmount,
          status: newStatus,
        },
      });

      // Update client balance
      await tx.client.update({
        where: { id: invoice.clientId },
        data: { balance: { decrement: amount } },
      });

      return pay;
    });

    await createAuditLog({
      action: 'ADD_PAYMENT',
      entity: 'Invoice',
      entityId: invoice.id,
      details: `Paiement de ${amount} ajouté à la facture ${invoice.number}`,
      userId: req.user!.id,
      companyId: req.user!.companyId,
      ipAddress: req.ip,
    });

    res.status(201).json({ success: true, data: payment });
  } catch (error) {
    next(error);
  }
}

export async function updateInvoice(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const existing = await prisma.invoice.findFirst({
      where: { id: req.params.id, companyId: req.user!.companyId },
      include: { items: true },
    });
    if (!existing) throw new NotFoundError('Facture introuvable');
    if (existing.status !== 'DRAFT') throw new BadRequestError('Seules les factures en brouillon peuvent être modifiées');

    const { clientId, issueDate, dueDate, discount, discountType, notes, terms, items } = req.body;

    // Calculate item totals
    const calculatedItems = items.map((item: any) => {
      const line = calcLineTotal(item.quantity, item.unitPrice, item.taxRate, item.discount);
      return { ...item, total: line.total };
    });

    // Calculate document totals
    const totals = calcDocumentTotals(items, discount || 0, discountType || 'percentage');

    const invoice = await prisma.$transaction(async (tx) => {
      // Restore stock from old items (skip SERVICE products)
      for (const oldItem of existing.items) {
        if (oldItem.productId) {
          const product = await tx.product.findUnique({ where: { id: oldItem.productId }, select: { type: true } });
          if (product?.type === 'SERVICE') continue;
          await tx.product.update({
            where: { id: oldItem.productId },
            data: { stock: { increment: oldItem.quantity } },
          });
          await tx.stockMovement.create({
            data: {
              productId: oldItem.productId,
              type: 'IN',
              quantity: oldItem.quantity,
              reason: `Modification facture ${existing.number}`,
              reference: existing.id,
            },
          });
        }
      }

      // Restore old client balance
      await tx.client.update({
        where: { id: existing.clientId },
        data: { balance: { decrement: existing.total } },
      });

      // Delete old items
      await tx.invoiceItem.deleteMany({ where: { invoiceId: existing.id } });

      // Update invoice
      const inv = await tx.invoice.update({
        where: { id: existing.id },
        data: {
          clientId: clientId || existing.clientId,
          issueDate: issueDate ? new Date(issueDate) : existing.issueDate,
          dueDate: dueDate ? new Date(dueDate) : existing.dueDate,
          discount: totals.discount,
          discountType: discountType || 'percentage',
          subtotal: totals.subtotal,
          taxAmount: totals.taxAmount,
          total: totals.total,
          notes,
          terms,
          items: {
            create: calculatedItems.map((item: any) => ({
              productId: item.productId || null,
              description: item.description,
              quantity: item.quantity,
              unitPrice: item.unitPrice,
              taxRate: item.taxRate,
              discount: item.discount || 0,
              total: item.total,
            })),
          },
        },
        include: {
          client: { select: { id: true, name: true } },
          items: true,
        },
      });

      // Deduct stock for new items (skip SERVICE products)
      for (const item of items) {
        if (item.productId) {
          const product = await tx.product.findUnique({ where: { id: item.productId }, select: { type: true } });
          if (product?.type === 'SERVICE') continue;
          await tx.product.update({
            where: { id: item.productId },
            data: { stock: { decrement: item.quantity } },
          });
          await tx.stockMovement.create({
            data: {
              productId: item.productId,
              type: 'OUT',
              quantity: item.quantity,
              reason: `Facture ${existing.number}`,
              reference: existing.id,
            },
          });
        }
      }

      // Update new client balance
      await tx.client.update({
        where: { id: clientId || existing.clientId },
        data: { balance: { increment: totals.total } },
      });

      return inv;
    });

    await createAuditLog({
      action: 'UPDATE',
      entity: 'Invoice',
      entityId: invoice.id,
      details: `Facture ${invoice.number} modifiée`,
      userId: req.user!.id,
      companyId: req.user!.companyId,
      ipAddress: req.ip,
    });

    res.json({ success: true, data: invoice });
  } catch (error) {
    next(error);
  }
}

export async function deleteInvoice(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const existing = await prisma.invoice.findFirst({
      where: { id: req.params.id, companyId: req.user!.companyId },
      include: { payments: true, items: true },
    });
    if (!existing) throw new NotFoundError('Facture introuvable');
    if (existing.payments.length > 0) throw new BadRequestError('Impossible de supprimer une facture avec des paiements');

    await prisma.$transaction(async (tx) => {
      // Restore stock for each item (skip SERVICE products)
      for (const item of existing.items) {
        if (item.productId) {
          const product = await tx.product.findUnique({ where: { id: item.productId }, select: { type: true } });
          if (product?.type === 'SERVICE') continue;
          await tx.product.update({
            where: { id: item.productId },
            data: { stock: { increment: item.quantity } },
          });
          await tx.stockMovement.create({
            data: {
              productId: item.productId,
              type: 'IN',
              quantity: item.quantity,
              reason: `Annulation facture ${existing.number}`,
              reference: existing.id,
            },
          });
        }
      }

      // Restore client balance
      await tx.client.update({
        where: { id: existing.clientId },
        data: { balance: { decrement: existing.total } },
      });

      await tx.invoice.update({
        where: { id: req.params.id },
        data: { status: 'CANCELLED' },
      });
    });

    res.json({ success: true, message: 'Facture annulée' });
  } catch (error) {
    next(error);
  }
}
