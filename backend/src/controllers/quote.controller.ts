import { Response, NextFunction } from 'express';
import prisma from '../utils/prisma';
import { AuthRequest } from '../middlewares/auth';
import { NotFoundError, BadRequestError } from '../utils/errors';
import { createAuditLog } from '../middlewares/auditLog';
import { calcLineTotal, calcDocumentTotals, generateNumber } from '../utils/helpers';

export async function getQuotes(req: AuthRequest, res: Response, next: NextFunction) {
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

    const [quotes, total] = await Promise.all([
      prisma.quote.findMany({
        where,
        skip,
        take: Number(limit),
        orderBy: { [sortBy]: sortOrder },
        include: {
          client: { select: { id: true, name: true, email: true } },
          _count: { select: { items: true } },
        },
      }),
      prisma.quote.count({ where }),
    ]);

    res.json({
      success: true,
      data: quotes,
      pagination: { page: Number(page), limit: Number(limit), total, totalPages: Math.ceil(total / Number(limit)) },
    });
  } catch (error) {
    next(error);
  }
}

export async function getQuote(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const quote = await prisma.quote.findFirst({
      where: { id: req.params.id, companyId: req.user!.companyId },
      include: {
        client: true,
        company: true,
        items: { include: { product: { select: { id: true, name: true, sku: true } } } },
      },
    });
    if (!quote) throw new NotFoundError('Devis introuvable');
    res.json({ success: true, data: quote });
  } catch (error) {
    next(error);
  }
}

export async function createQuote(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const { clientId, issueDate, validUntil, discount, discountType, notes, terms, items } = req.body;

    // Calculate item totals
    const calculatedItems = items.map((item: any) => {
      const line = calcLineTotal(item.quantity, item.unitPrice, item.taxRate, item.discount);
      return { ...item, total: line.total };
    });

    // Calculate document totals
    const totals = calcDocumentTotals(items, discount || 0, discountType || 'percentage');

    // Generate quote number inside creation to avoid gaps
    const company = await prisma.company.update({
      where: { id: req.user!.companyId },
      data: { quoteCounter: { increment: 1 } },
    });
    const number = generateNumber(company.quotePrefix, company.quoteCounter);

    const quote = await prisma.quote.create({
      data: {
        number,
        clientId,
        companyId: req.user!.companyId,
        issueDate: issueDate ? new Date(issueDate) : new Date(),
        validUntil: validUntil ? new Date(validUntil) : undefined,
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

    await createAuditLog({
      action: 'CREATE',
      entity: 'Quote',
      entityId: quote.id,
      details: `Devis ${quote.number} créé pour ${quote.client.name}`,
      userId: req.user!.id,
      companyId: req.user!.companyId,
      ipAddress: req.ip,
    });

    res.status(201).json({ success: true, data: quote });
  } catch (error) {
    next(error);
  }
}

export async function updateQuote(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const existing = await prisma.quote.findFirst({
      where: { id: req.params.id, companyId: req.user!.companyId },
      include: { items: true },
    });
    if (!existing) throw new NotFoundError('Devis introuvable');
    if (!['DRAFT', 'SENT'].includes(existing.status)) throw new BadRequestError('Seuls les devis en brouillon ou envoyés peuvent être modifiés');
    if (existing.invoiceId) throw new BadRequestError('Ce devis a déjà été converti en facture');

    const { clientId, issueDate, validUntil, discount, discountType, notes, terms, items } = req.body;

    // Calculate item totals
    const calculatedItems = items.map((item: any) => {
      const line = calcLineTotal(item.quantity, item.unitPrice, item.taxRate, item.discount);
      return { ...item, total: line.total };
    });

    // Calculate document totals
    const totals = calcDocumentTotals(items, discount || 0, discountType || 'percentage');

    // Delete old items then update
    await prisma.quoteItem.deleteMany({ where: { quoteId: existing.id } });

    const quote = await prisma.quote.update({
      where: { id: existing.id },
      data: {
        clientId: clientId || existing.clientId,
        issueDate: issueDate ? new Date(issueDate) : existing.issueDate,
        validUntil: validUntil ? new Date(validUntil) : existing.validUntil,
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

    await createAuditLog({
      action: 'UPDATE',
      entity: 'Quote',
      entityId: quote.id,
      details: `Devis ${quote.number} modifié`,
      userId: req.user!.id,
      companyId: req.user!.companyId,
      ipAddress: req.ip,
    });

    res.json({ success: true, data: quote });
  } catch (error) {
    next(error);
  }
}

export async function updateQuoteStatus(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const { status } = req.body;
    const existing = await prisma.quote.findFirst({
      where: { id: req.params.id, companyId: req.user!.companyId },
    });
    if (!existing) throw new NotFoundError('Devis introuvable');

    const quote = await prisma.quote.update({
      where: { id: req.params.id },
      data: { status },
    });

    await createAuditLog({
      action: 'UPDATE_STATUS',
      entity: 'Quote',
      entityId: quote.id,
      details: `Statut du devis ${quote.number} changé en ${status}`,
      userId: req.user!.id,
      companyId: req.user!.companyId,
      ipAddress: req.ip,
    });

    res.json({ success: true, data: quote });
  } catch (error) {
    next(error);
  }
}

export async function convertQuoteToInvoice(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const quote = await prisma.quote.findFirst({
      where: { id: req.params.id, companyId: req.user!.companyId },
      include: { items: true, client: true },
    });

    if (!quote) throw new NotFoundError('Devis introuvable');
    if (quote.invoiceId) throw new BadRequestError('Ce devis a déjà été converti en facture');
    if (!['SENT', 'ACCEPTED'].includes(quote.status)) throw new BadRequestError('Le devis doit être envoyé ou accepté avant conversion');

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
          clientId: quote.clientId,
          companyId: req.user!.companyId,
          subtotal: quote.subtotal,
          taxAmount: quote.taxAmount,
          discount: quote.discount,
          discountType: quote.discountType,
          total: quote.total,
          notes: quote.notes,
          terms: quote.terms,
          dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
          items: {
            create: quote.items.map((item) => ({
              productId: item.productId,
              description: item.description,
              quantity: item.quantity,
              unitPrice: item.unitPrice,
              taxRate: item.taxRate,
              discount: item.discount,
              total: item.total,
            })),
          },
        },
        include: { items: true, client: true },
      });

      // Link quote to invoice
      await tx.quote.update({
        where: { id: quote.id },
        data: { invoiceId: inv.id, status: 'ACCEPTED' },
      });

      // Deduct stock for each product (skip SERVICE products)
      for (const item of quote.items) {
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
        where: { id: quote.clientId },
        data: { balance: { increment: quote.total } },
      });

      return inv;
    });

    await createAuditLog({
      action: 'CONVERT_TO_INVOICE',
      entity: 'Quote',
      entityId: quote.id,
      details: `Devis ${quote.number} converti en facture ${invoice.number}`,
      userId: req.user!.id,
      companyId: req.user!.companyId,
      ipAddress: req.ip,
    });

    res.status(201).json({ success: true, data: invoice });
  } catch (error) {
    next(error);
  }
}

export async function deleteQuote(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const existing = await prisma.quote.findFirst({
      where: { id: req.params.id, companyId: req.user!.companyId },
    });
    if (!existing) throw new NotFoundError('Devis introuvable');
    if (existing.invoiceId) throw new BadRequestError('Impossible de supprimer un devis déjà converti');

    await prisma.quote.delete({ where: { id: req.params.id } });

    res.json({ success: true, message: 'Devis supprimé' });
  } catch (error) {
    next(error);
  }
}
