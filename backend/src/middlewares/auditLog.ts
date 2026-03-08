import prisma from '../utils/prisma';

export async function createAuditLog(params: {
  action: string;
  entity: string;
  entityId?: string;
  details?: string;
  userId: string;
  companyId: string;
  ipAddress?: string;
}) {
  try {
    await prisma.auditLog.create({ data: params });
  } catch (error) {
    console.error('Failed to create audit log:', error);
  }
}
