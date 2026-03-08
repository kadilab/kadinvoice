import { Response, NextFunction } from 'express';
import prisma from '../utils/prisma';
import { AuthRequest } from '../middlewares/auth';
import { NotFoundError } from '../utils/errors';

export async function getExpenses(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const { page = 1, limit = 10, search, category, sortBy = 'date', sortOrder = 'desc' } = req.query as any;
    const skip = (Number(page) - 1) * Number(limit);

    const where: any = { companyId: req.user!.companyId };
    if (category) where.category = category;
    if (search) {
      where.OR = [
        { description: { contains: search } },
        { reference: { contains: search } },
      ];
    }

    const [expenses, total] = await Promise.all([
      prisma.expense.findMany({
        where,
        skip,
        take: Number(limit),
        orderBy: { [sortBy]: sortOrder },
        include: { supplier: { select: { id: true, name: true } } },
      }),
      prisma.expense.count({ where }),
    ]);

    res.json({
      success: true,
      data: expenses,
      pagination: { page: Number(page), limit: Number(limit), total, totalPages: Math.ceil(total / Number(limit)) },
    });
  } catch (error) {
    next(error);
  }
}

export async function getExpense(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const expense = await prisma.expense.findFirst({
      where: { id: req.params.id, companyId: req.user!.companyId },
      include: { supplier: true },
    });
    if (!expense) throw new NotFoundError('Dépense introuvable');
    res.json({ success: true, data: expense });
  } catch (error) {
    next(error);
  }
}

export async function createExpense(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const data = { ...req.body, companyId: req.user!.companyId };
    if (data.date) data.date = new Date(data.date);
    const expense = await prisma.expense.create({
      data,
      include: { supplier: { select: { id: true, name: true } } },
    });
    res.status(201).json({ success: true, data: expense });
  } catch (error) {
    next(error);
  }
}

export async function updateExpense(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const existing = await prisma.expense.findFirst({
      where: { id: req.params.id, companyId: req.user!.companyId },
    });
    if (!existing) throw new NotFoundError('Dépense introuvable');

    const data = { ...req.body };
    if (data.date) data.date = new Date(data.date);
    const expense = await prisma.expense.update({
      where: { id: req.params.id },
      data,
    });
    res.json({ success: true, data: expense });
  } catch (error) {
    next(error);
  }
}

export async function deleteExpense(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const existing = await prisma.expense.findFirst({
      where: { id: req.params.id, companyId: req.user!.companyId },
    });
    if (!existing) throw new NotFoundError('Dépense introuvable');

    await prisma.expense.delete({ where: { id: req.params.id } });
    res.json({ success: true, message: 'Dépense supprimée' });
  } catch (error) {
    next(error);
  }
}
