import { Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import prisma from '../utils/prisma';
import { AuthRequest } from '../middlewares/auth';
import { UnauthorizedError, ConflictError, NotFoundError } from '../utils/errors';
import { createAuditLog } from '../middlewares/auditLog';

function generateTokens(payload: { userId: string; email: string; role: string; companyId: string }) {
  const accessToken = jwt.sign(payload, process.env.JWT_SECRET!, {
    expiresIn: process.env.JWT_EXPIRES_IN || '15m',
  });
  const refreshToken = jwt.sign(payload, process.env.JWT_REFRESH_SECRET!, {
    expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  });
  return { accessToken, refreshToken };
}

export async function register(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const { email, password, firstName, lastName, companyName } = req.body;

    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      throw new ConflictError('Un utilisateur avec cet email existe déjà');
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const result = await prisma.$transaction(async (tx) => {
      const company = await tx.company.create({
        data: { name: companyName },
      });

      const user = await tx.user.create({
        data: {
          email,
          password: hashedPassword,
          firstName,
          lastName,
          role: 'ADMIN',
          companyId: company.id,
        },
      });

      return { user, company };
    });

    const tokenPayload = {
      userId: result.user.id,
      email: result.user.email,
      role: result.user.role,
      companyId: result.company.id,
    };

    const { accessToken, refreshToken } = generateTokens(tokenPayload);

    await prisma.user.update({
      where: { id: result.user.id },
      data: { refreshToken },
    });

    await createAuditLog({
      action: 'REGISTER',
      entity: 'User',
      entityId: result.user.id,
      userId: result.user.id,
      companyId: result.company.id,
      ipAddress: req.ip,
    });

    res.status(201).json({
      success: true,
      data: {
        user: {
          id: result.user.id,
          email: result.user.email,
          firstName: result.user.firstName,
          lastName: result.user.lastName,
          role: result.user.role,
        },
        company: {
          id: result.company.id,
          name: result.company.name,
        },
        accessToken,
        refreshToken,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function login(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const { email, password } = req.body;

    const user = await prisma.user.findUnique({
      where: { email },
      include: { company: { select: { id: true, name: true, logo: true, currency: true } } },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedError('Email ou mot de passe incorrect');
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      throw new UnauthorizedError('Email ou mot de passe incorrect');
    }

    const tokenPayload = {
      userId: user.id,
      email: user.email,
      role: user.role,
      companyId: user.companyId!,
    };

    const { accessToken, refreshToken } = generateTokens(tokenPayload);

    await prisma.user.update({
      where: { id: user.id },
      data: { refreshToken },
    });

    await createAuditLog({
      action: 'LOGIN',
      entity: 'User',
      entityId: user.id,
      userId: user.id,
      companyId: user.companyId!,
      ipAddress: req.ip,
    });

    res.json({
      success: true,
      data: {
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role,
          avatar: user.avatar,
        },
        company: user.company,
        accessToken,
        refreshToken,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function refreshToken(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const { refreshToken: token } = req.body;
    if (!token) throw new UnauthorizedError('Refresh token manquant');

    const decoded = jwt.verify(token, process.env.JWT_REFRESH_SECRET!) as any;

    const user = await prisma.user.findUnique({ where: { id: decoded.userId } });
    if (!user || user.refreshToken !== token) {
      throw new UnauthorizedError('Refresh token invalide');
    }

    const tokenPayload = {
      userId: user.id,
      email: user.email,
      role: user.role,
      companyId: user.companyId!,
    };

    const tokens = generateTokens(tokenPayload);

    await prisma.user.update({
      where: { id: user.id },
      data: { refreshToken: tokens.refreshToken },
    });

    res.json({ success: true, data: tokens });
  } catch (error) {
    next(error);
  }
}

export async function getProfile(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: {
        id: true, email: true, firstName: true, lastName: true,
        role: true, avatar: true, createdAt: true,
        company: { select: { id: true, name: true, logo: true, currency: true, taxRate: true } },
      },
    });

    if (!user) throw new NotFoundError('Utilisateur introuvable');

    res.json({ success: true, data: user });
  } catch (error) {
    next(error);
  }
}

export async function updateProfile(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const { firstName, lastName, currentPassword, newPassword } = req.body;

    const updateData: any = {};
    if (firstName) updateData.firstName = firstName;
    if (lastName) updateData.lastName = lastName;

    if (newPassword) {
      const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
      const isMatch = await bcrypt.compare(currentPassword, user!.password);
      if (!isMatch) throw new UnauthorizedError('Mot de passe actuel incorrect');
      updateData.password = await bcrypt.hash(newPassword, 12);
    }

    const user = await prisma.user.update({
      where: { id: req.user!.id },
      data: updateData,
      select: { id: true, email: true, firstName: true, lastName: true, role: true },
    });

    res.json({ success: true, data: user });
  } catch (error) {
    next(error);
  }
}

export async function logout(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    await prisma.user.update({
      where: { id: req.user!.id },
      data: { refreshToken: null },
    });
    res.json({ success: true, message: 'Déconnexion réussie' });
  } catch (error) {
    next(error);
  }
}
