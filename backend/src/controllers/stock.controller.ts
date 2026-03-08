import { Response, NextFunction } from 'express';
import prisma from '../utils/prisma';
import { AuthRequest } from '../middlewares/auth';
import { NotFoundError, BadRequestError } from '../utils/errors';
import { createAuditLog } from '../middlewares/auditLog';

export async function getStockMovements(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const { page = 1, limit = 20, productId, type } = req.query as any;
    const skip = (Number(page) - 1) * Number(limit);

    const where: any = {
      product: { companyId: req.user!.companyId },
    };
    if (productId) where.productId = productId;
    if (type) where.type = type;

    const [movements, total] = await Promise.all([
      prisma.stockMovement.findMany({
        where,
        skip,
        take: Number(limit),
        orderBy: { createdAt: 'desc' },
        include: { product: { select: { id: true, name: true, sku: true } } },
      }),
      prisma.stockMovement.count({ where }),
    ]);

    res.json({
      success: true,
      data: movements,
      pagination: { page: Number(page), limit: Number(limit), total, totalPages: Math.ceil(total / Number(limit)) },
    });
  } catch (error) {
    next(error);
  }
}

export async function createStockMovement(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const { productId, type, quantity, reason } = req.body;

    const product = await prisma.product.findFirst({
      where: { id: productId, companyId: req.user!.companyId },
    });
    if (!product) throw new NotFoundError('Produit introuvable');

    if (type === 'OUT' && product.stock < quantity) {
      throw new BadRequestError('Stock insuffisant');
    }

    const stockChange = type === 'OUT' ? -quantity : (type === 'ADJUSTMENT' ? quantity - product.stock : quantity);

    await prisma.$transaction(async (tx) => {
      await tx.stockMovement.create({
        data: { productId, type, quantity, reason },
      });

      if (type === 'ADJUSTMENT') {
        await tx.product.update({
          where: { id: productId },
          data: { stock: quantity },
        });
      } else {
        await tx.product.update({
          where: { id: productId },
          data: { stock: { increment: type === 'IN' ? quantity : -quantity } },
        });
      }
    });

    await createAuditLog({
      action: 'STOCK_MOVEMENT',
      entity: 'Product',
      entityId: productId,
      details: `Mouvement de stock: ${type} ${quantity} pour "${product.name}"`,
      userId: req.user!.id,
      companyId: req.user!.companyId,
      ipAddress: req.ip,
    });

    res.status(201).json({ success: true, message: 'Mouvement de stock enregistré' });
  } catch (error) {
    next(error);
  }
}
