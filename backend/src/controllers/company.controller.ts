import { Response, NextFunction } from 'express';
import prisma from '../utils/prisma';
import { AuthRequest } from '../middlewares/auth';
import { NotFoundError } from '../utils/errors';
import path from 'path';
import fs from 'fs';

export async function getCompany(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const company = await prisma.company.findUnique({
      where: { id: req.user!.companyId },
    });
    if (!company) throw new NotFoundError('Entreprise introuvable');
    res.json({ success: true, data: company });
  } catch (error) {
    next(error);
  }
}

export async function updateCompany(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const company = await prisma.company.update({
      where: { id: req.user!.companyId },
      data: req.body,
    });
    res.json({ success: true, data: company });
  } catch (error) {
    next(error);
  }
}

export async function getCompanyUsers(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const users = await prisma.user.findMany({
      where: { companyId: req.user!.companyId },
      select: {
        id: true, email: true, firstName: true, lastName: true,
        role: true, isActive: true, createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ success: true, data: users });
  } catch (error) {
    next(error);
  }
}

export async function uploadLogo(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Aucun fichier téléchargé' });
    }

    // Delete old logo if exists
    const currentCompany = await prisma.company.findUnique({
      where: { id: req.user!.companyId },
      select: { logo: true },
    });
    if (currentCompany?.logo) {
      const oldPath = path.join(__dirname, '..', '..', 'uploads', currentCompany.logo);
      if (fs.existsSync(oldPath)) {
        fs.unlinkSync(oldPath);
      }
    }

    const logoPath = req.file.filename;
    const company = await prisma.company.update({
      where: { id: req.user!.companyId },
      data: { logo: logoPath },
    });

    res.json({ success: true, data: { logo: logoPath } });
  } catch (error) {
    next(error);
  }
}

export async function deleteLogo(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const currentCompany = await prisma.company.findUnique({
      where: { id: req.user!.companyId },
      select: { logo: true },
    });

    if (currentCompany?.logo) {
      const logoPath = path.join(__dirname, '..', '..', 'uploads', currentCompany.logo);
      if (fs.existsSync(logoPath)) {
        fs.unlinkSync(logoPath);
      }
    }

    await prisma.company.update({
      where: { id: req.user!.companyId },
      data: { logo: null },
    });

    res.json({ success: true, message: 'Logo supprimé' });
  } catch (error) {
    next(error);
  }
}

export async function uploadLogoDark(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Aucun fichier téléchargé' });
    }

    // Delete old dark logo if exists
    const currentCompany = await prisma.company.findUnique({
      where: { id: req.user!.companyId },
      select: { logoDark: true },
    });
    if (currentCompany?.logoDark) {
      const oldPath = path.join(__dirname, '..', '..', 'uploads', currentCompany.logoDark);
      if (fs.existsSync(oldPath)) {
        fs.unlinkSync(oldPath);
      }
    }

    const logoPath = req.file.filename;
    await prisma.company.update({
      where: { id: req.user!.companyId },
      data: { logoDark: logoPath },
    });

    res.json({ success: true, data: { logoDark: logoPath } });
  } catch (error) {
    next(error);
  }
}

export async function deleteLogoDark(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const currentCompany = await prisma.company.findUnique({
      where: { id: req.user!.companyId },
      select: { logoDark: true },
    });

    if (currentCompany?.logoDark) {
      const logoPath = path.join(__dirname, '..', '..', 'uploads', currentCompany.logoDark);
      if (fs.existsSync(logoPath)) {
        fs.unlinkSync(logoPath);
      }
    }

    await prisma.company.update({
      where: { id: req.user!.companyId },
      data: { logoDark: null },
    });

    res.json({ success: true, message: 'Logo dark supprimé' });
  } catch (error) {
    next(error);
  }
}
