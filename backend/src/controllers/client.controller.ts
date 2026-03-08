import { Response, NextFunction } from 'express';
import prisma from '../utils/prisma';
import { AuthRequest } from '../middlewares/auth';
import { NotFoundError } from '../utils/errors';
import { createAuditLog } from '../middlewares/auditLog';

export async function getClients(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const { page = 1, limit = 10, search, sortBy = 'createdAt', sortOrder = 'desc' } = req.query as any;
    const skip = (Number(page) - 1) * Number(limit);

    const where: any = { companyId: req.user!.companyId, isActive: true };
    if (search) {
      where.OR = [
        { name: { contains: search } },
        { email: { contains: search } },
        { contactName: { contains: search } },
        { city: { contains: search } },
      ];
    }

    const [clients, total] = await Promise.all([
      prisma.client.findMany({
        where,
        skip,
        take: Number(limit),
        orderBy: { [sortBy]: sortOrder },
        include: { _count: { select: { invoices: true, quotes: true } } },
      }),
      prisma.client.count({ where }),
    ]);

    res.json({
      success: true,
      data: clients,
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

export async function getClient(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const client = await prisma.client.findFirst({
      where: { id: req.params.id, companyId: req.user!.companyId, isActive: true },
      include: {
        invoices: { orderBy: { createdAt: 'desc' }, take: 10 },
        quotes: { orderBy: { createdAt: 'desc' }, take: 10 },
      },
    });

    if (!client) throw new NotFoundError('Client introuvable');
    res.json({ success: true, data: client });
  } catch (error) {
    next(error);
  }
}

export async function createClient(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const client = await prisma.client.create({
      data: { ...req.body, companyId: req.user!.companyId },
    });

    await createAuditLog({
      action: 'CREATE',
      entity: 'Client',
      entityId: client.id,
      details: `Client "${client.name}" créé`,
      userId: req.user!.id,
      companyId: req.user!.companyId,
      ipAddress: req.ip,
    });

    res.status(201).json({ success: true, data: client });
  } catch (error) {
    next(error);
  }
}

export async function updateClient(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const existing = await prisma.client.findFirst({
      where: { id: req.params.id, companyId: req.user!.companyId },
    });
    if (!existing) throw new NotFoundError('Client introuvable');

    const client = await prisma.client.update({
      where: { id: req.params.id },
      data: req.body,
    });

    await createAuditLog({
      action: 'UPDATE',
      entity: 'Client',
      entityId: client.id,
      details: `Client "${client.name}" modifié`,
      userId: req.user!.id,
      companyId: req.user!.companyId,
      ipAddress: req.ip,
    });

    res.json({ success: true, data: client });
  } catch (error) {
    next(error);
  }
}

export async function deleteClient(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const existing = await prisma.client.findFirst({
      where: { id: req.params.id, companyId: req.user!.companyId },
    });
    if (!existing) throw new NotFoundError('Client introuvable');

    await prisma.client.update({
      where: { id: req.params.id },
      data: { isActive: false },
    });

    await createAuditLog({
      action: 'DELETE',
      entity: 'Client',
      entityId: req.params.id,
      details: `Client "${existing.name}" supprimé`,
      userId: req.user!.id,
      companyId: req.user!.companyId,
      ipAddress: req.ip,
    });

    res.json({ success: true, message: 'Client supprimé' });
  } catch (error) {
    next(error);
  }
}
