import { Response, NextFunction } from 'express';
import prisma from '../utils/prisma';
import { AuthRequest } from '../middlewares/auth';
import { NotFoundError } from '../utils/errors';

export async function getSuppliers(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const { search } = req.query as any;
    const where: any = { companyId: req.user!.companyId };
    if (search) {
      where.OR = [
        { name: { contains: search } },
        { email: { contains: search } },
      ];
    }

    const suppliers = await prisma.supplier.findMany({
      where,
      include: { _count: { select: { expenses: true } } },
      orderBy: { name: 'asc' },
    });
    res.json({ success: true, data: suppliers });
  } catch (error) {
    next(error);
  }
}

export async function createSupplier(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const supplier = await prisma.supplier.create({
      data: { ...req.body, companyId: req.user!.companyId },
    });
    res.status(201).json({ success: true, data: supplier });
  } catch (error) {
    next(error);
  }
}

export async function updateSupplier(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const existing = await prisma.supplier.findFirst({
      where: { id: req.params.id, companyId: req.user!.companyId },
    });
    if (!existing) throw new NotFoundError('Fournisseur introuvable');

    const supplier = await prisma.supplier.update({
      where: { id: req.params.id },
      data: req.body,
    });
    res.json({ success: true, data: supplier });
  } catch (error) {
    next(error);
  }
}

export async function deleteSupplier(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const existing = await prisma.supplier.findFirst({
      where: { id: req.params.id, companyId: req.user!.companyId },
    });
    if (!existing) throw new NotFoundError('Fournisseur introuvable');

    await prisma.supplier.delete({ where: { id: req.params.id } });
    res.json({ success: true, message: 'Fournisseur supprimé' });
  } catch (error) {
    next(error);
  }
}
