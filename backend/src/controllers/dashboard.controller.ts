import { Response, NextFunction } from 'express';
import prisma from '../utils/prisma';
import { AuthRequest } from '../middlewares/auth';

export async function getDashboard(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const companyId = req.user!.companyId;
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfYear = new Date(now.getFullYear(), 0, 1);

    const [
      totalClients,
      totalProducts,
      totalInvoices,
      totalQuotes,
      paidInvoicesAgg,
      pendingInvoicesAgg,
      overdueInvoicesAgg,
      allInvoicesAgg,
      recentInvoices,
      recentQuotes,
    ] = await Promise.all([
      prisma.client.count({ where: { companyId, isActive: true } }),
      prisma.product.count({ where: { companyId, isActive: true } }),
      prisma.invoice.count({ where: { companyId } }),
      prisma.quote.count({ where: { companyId } }),

      // Paid total
      prisma.invoice.aggregate({
        where: { companyId, status: 'PAID' },
        _sum: { paidAmount: true },
      }),
      // Pending total
      prisma.invoice.aggregate({
        where: { companyId, status: 'SENT' },
        _sum: { total: true },
      }),
      // Overdue total
      prisma.invoice.aggregate({
        where: { companyId, status: 'OVERDUE' },
        _sum: { total: true },
      }),
      // All invoices total
      prisma.invoice.aggregate({
        where: { companyId },
        _sum: { total: true },
      }),

      // Recent invoices
      prisma.invoice.findMany({
        where: { companyId },
        orderBy: { createdAt: 'desc' },
        take: 5,
        include: { client: { select: { name: true } } },
      }),
      // Recent quotes
      prisma.quote.findMany({
        where: { companyId },
        orderBy: { createdAt: 'desc' },
        take: 5,
        include: { client: { select: { name: true } } },
      }),
    ]);

    // Low stock - use raw MySQL query since Prisma can't compare two columns
    const lowStock: any[] = await prisma.$queryRawUnsafe(
      `SELECT id, name, sku, stock, minStock FROM Product WHERE companyId = ? AND isActive = true AND stock <= minStock ORDER BY stock ASC LIMIT 10`,
      companyId
    );

    // Top products via raw MySQL query
    const topProducts: any[] = await prisma.$queryRawUnsafe(
      `SELECT p.id, p.name, p.sku, CAST(SUM(ii.quantity) AS SIGNED) as totalSold, SUM(ii.total) as totalRevenue
       FROM InvoiceItem ii
       JOIN Product p ON ii.productId = p.id
       JOIN Invoice i ON ii.invoiceId = i.id
       WHERE i.companyId = ? AND i.status = 'PAID'
       GROUP BY p.id, p.name, p.sku
       ORDER BY totalSold DESC
       LIMIT 5`,
      companyId
    );

    // Monthly revenue chart (last 12 months) - MySQL syntax
    const monthlyChart: any[] = await prisma.$queryRawUnsafe(
      `SELECT DATE_FORMAT(issueDate, '%Y-%m') as month, SUM(paidAmount) as revenue
       FROM Invoice
       WHERE companyId = ? AND status = 'PAID' AND issueDate >= ?
       GROUP BY DATE_FORMAT(issueDate, '%Y-%m')
       ORDER BY month ASC`,
      companyId,
      new Date(now.getFullYear() - 1, now.getMonth(), 1)
    );

    // Invoice counts by status
    const invoicesByStatus = await prisma.invoice.groupBy({
      by: ['status'],
      where: { companyId },
      _count: { id: true },
    });

    res.json({
      success: true,
      data: {
        totalClients,
        totalProducts,
        totalInvoices,
        totalQuotes,
        revenue: {
          total: allInvoicesAgg._sum.total || 0,
          paid: paidInvoicesAgg._sum.paidAmount || 0,
          pending: pendingInvoicesAgg._sum.total || 0,
          overdue: overdueInvoicesAgg._sum.total || 0,
        },
        recentInvoices,
        recentQuotes,
        topProducts: topProducts.map((p: any) => ({
          name: p.name,
          totalQuantity: Number(p.totalSold) || 0,
          totalRevenue: Number(p.totalRevenue) || 0,
        })),
        lowStockProducts: lowStock.map((p: any) => ({
          name: p.name,
          reference: p.sku,
          stock: p.stock,
          minStock: p.minStock,
        })),
        monthlyRevenue: monthlyChart.map((m: any) => ({
          month: m.month,
          total: Number(m.revenue) || 0,
        })),
        invoicesByStatus: invoicesByStatus.map((s) => ({
          status: s.status,
          count: s._count.id,
        })),
      },
    });
  } catch (error) {
    next(error);
  }
}
