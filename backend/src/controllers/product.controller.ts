import { Response, NextFunction } from 'express';
import prisma from '../utils/prisma';
import { AuthRequest } from '../middlewares/auth';
import { NotFoundError } from '../utils/errors';
import { createAuditLog } from '../middlewares/auditLog';

export async function getProducts(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const { page = 1, limit = 10, search, sortBy = 'createdAt', sortOrder = 'desc', categoryId } = req.query as any;
    const skip = (Number(page) - 1) * Number(limit);

    const where: any = { companyId: req.user!.companyId, isActive: true };
    if (search) {
      where.OR = [
        { name: { contains: search } },
        { sku: { contains: search } },
        { barcode: { contains: search } },
      ];
    }
    if (categoryId) where.categoryId = categoryId;

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        skip,
        take: Number(limit),
        orderBy: { [sortBy]: sortOrder },
        include: { category: { select: { id: true, name: true } } },
      }),
      prisma.product.count({ where }),
    ]);

    res.json({
      success: true,
      data: products,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        totalPages: Math.ceil(total / Number(limit)),
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function getProduct(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const product = await prisma.product.findFirst({
      where: { id: req.params.id, companyId: req.user!.companyId, isActive: true },
      include: {
        category: true,
        stockMovements: { orderBy: { createdAt: 'desc' }, take: 20 },
      },
    });
    if (!product) throw new NotFoundError('Produit introuvable');
    res.json({ success: true, data: product });
  } catch (error) {
    next(error);
  }
}

export async function createProduct(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const product = await prisma.product.create({
      data: { ...req.body, companyId: req.user!.companyId },
      include: { category: { select: { id: true, name: true } } },
    });

    // Create initial stock movement (only for PRODUCT type)
    if (product.stock > 0 && product.type !== 'SERVICE') {
      await prisma.stockMovement.create({
        data: {
          productId: product.id,
          type: 'IN',
          quantity: product.stock,
          reason: 'Stock initial',
        },
      });
    }

    await createAuditLog({
      action: 'CREATE',
      entity: 'Product',
      entityId: product.id,
      details: `Produit "${product.name}" créé`,
      userId: req.user!.id,
      companyId: req.user!.companyId,
      ipAddress: req.ip,
    });

    res.status(201).json({ success: true, data: product });
  } catch (error) {
    next(error);
  }
}

export async function updateProduct(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const existing = await prisma.product.findFirst({
      where: { id: req.params.id, companyId: req.user!.companyId },
    });
    if (!existing) throw new NotFoundError('Produit introuvable');

    const product = await prisma.product.update({
      where: { id: req.params.id },
      data: req.body,
      include: { category: { select: { id: true, name: true } } },
    });

    await createAuditLog({
      action: 'UPDATE',
      entity: 'Product',
      entityId: product.id,
      details: `Produit "${product.name}" modifié`,
      userId: req.user!.id,
      companyId: req.user!.companyId,
      ipAddress: req.ip,
    });

    res.json({ success: true, data: product });
  } catch (error) {
    next(error);
  }
}

export async function deleteProduct(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const existing = await prisma.product.findFirst({
      where: { id: req.params.id, companyId: req.user!.companyId },
    });
    if (!existing) throw new NotFoundError('Produit introuvable');

    await prisma.product.update({
      where: { id: req.params.id },
      data: { isActive: false },
    });

    await createAuditLog({
      action: 'DELETE',
      entity: 'Product',
      entityId: req.params.id,
      details: `Produit "${existing.name}" supprimé`,
      userId: req.user!.id,
      companyId: req.user!.companyId,
      ipAddress: req.ip,
    });

    res.json({ success: true, message: 'Produit supprimé' });
  } catch (error) {
    next(error);
  }
}

export async function getLowStockProducts(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const lowStock = await prisma.$queryRawUnsafe(
      `SELECT p.*, c.name as categoryName
       FROM Product p
       LEFT JOIN Category c ON p.categoryId = c.id
       WHERE p.companyId = ?
         AND p.isActive = true
         AND p.stock <= p.minStock
       ORDER BY p.stock ASC`,
      req.user!.companyId
    );

    res.json({ success: true, data: lowStock });
  } catch (error) {
    next(error);
  }
}
