import { Response, NextFunction } from 'express';
import prisma from '../utils/prisma';
import { AuthRequest } from '../middlewares/auth';

export async function getSalesReport(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const { startDate, endDate } = req.query as any;
    const companyId = req.user!.companyId;

    const dateFilter: any = {};
    if (startDate) dateFilter.gte = new Date(startDate);
    if (endDate) dateFilter.lte = new Date(endDate);

    const invoiceWhere: any = { companyId, status: 'PAID' };
    if (Object.keys(dateFilter).length > 0) invoiceWhere.issueDate = dateFilter;

    const [invoices, summary] = await Promise.all([
      prisma.invoice.findMany({
        where: invoiceWhere,
        include: { client: { select: { name: true } } },
        orderBy: { issueDate: 'desc' },
      }),
      prisma.invoice.aggregate({
        where: invoiceWhere,
        _sum: { total: true, paidAmount: true, taxAmount: true },
        _count: true,
      }),
    ]);

    res.json({
      success: true,
      data: {
        invoices,
        summary: {
          totalInvoices: summary._count,
          totalAmount: summary._sum.total || 0,
          totalPaid: summary._sum.paidAmount || 0,
          totalTax: summary._sum.taxAmount || 0,
        },
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function getStockReport(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const companyId = req.user!.companyId;

    const products = await prisma.product.findMany({
      where: { companyId, isActive: true },
      include: { category: { select: { name: true } } },
      orderBy: { name: 'asc' },
    });

    const totalValue = products.reduce((acc, p) => acc + p.stock * p.purchasePrice, 0);
    const totalSaleValue = products.reduce((acc, p) => acc + p.stock * p.salePrice, 0);

    res.json({
      success: true,
      data: {
        products,
        summary: {
          totalProducts: products.length,
          totalStock: products.reduce((acc, p) => acc + p.stock, 0),
          totalPurchaseValue: Math.round(totalValue * 100) / 100,
          totalSaleValue: Math.round(totalSaleValue * 100) / 100,
          lowStockCount: products.filter((p) => p.stock <= p.minStock).length,
        },
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function getTaxReport(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const { startDate, endDate } = req.query as any;
    const companyId = req.user!.companyId;

    const dateFilter: any = {};
    if (startDate) dateFilter.gte = new Date(startDate);
    if (endDate) dateFilter.lte = new Date(endDate);

    const invoiceWhere: any = { companyId, status: { in: ['PAID', 'SENT'] } };
    if (Object.keys(dateFilter).length > 0) invoiceWhere.issueDate = dateFilter;

    let query = `SELECT
        DATE_FORMAT(issueDate, '%Y-%m') as month,
        SUM(taxAmount) as totalTax,
        SUM(subtotal) as totalHT,
        SUM(total) as totalTTC,
        CAST(COUNT(*) AS SIGNED) as invoiceCount
      FROM Invoice
      WHERE companyId = ? AND status IN ('PAID', 'SENT')`;
    const params: any[] = [companyId];

    if (startDate) {
      query += ` AND issueDate >= ?`;
      params.push(new Date(startDate));
    }
    if (endDate) {
      query += ` AND issueDate <= ?`;
      params.push(new Date(endDate));
    }

    query += ` GROUP BY DATE_FORMAT(issueDate, '%Y-%m') ORDER BY month DESC`;

    const taxByMonthRaw: any = await prisma.$queryRawUnsafe(query, ...params);
    const taxByMonth = taxByMonthRaw.map((r: any) => ({
      ...r,
      totalTax: Number(r.totalTax),
      totalHT: Number(r.totalHT),
      totalTTC: Number(r.totalTTC),
      invoiceCount: Number(r.invoiceCount),
    }));

    const summary = await prisma.invoice.aggregate({
      where: invoiceWhere,
      _sum: { taxAmount: true, subtotal: true, total: true },
      _count: true,
    });

    res.json({
      success: true,
      data: {
        taxByMonth,
        summary: {
          totalTax: summary._sum.taxAmount || 0,
          totalHT: summary._sum.subtotal || 0,
          totalTTC: summary._sum.total || 0,
          invoiceCount: summary._count,
        },
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function getProfitReport(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const { startDate, endDate } = req.query as any;
    const companyId = req.user!.companyId;

    const dateFilter: any = {};
    if (startDate) dateFilter.gte = new Date(startDate);
    if (endDate) dateFilter.lte = new Date(endDate);

    const revenueWhere: any = { companyId, status: 'PAID' };
    const expenseWhere: any = { companyId };
    if (Object.keys(dateFilter).length > 0) {
      revenueWhere.issueDate = dateFilter;
      expenseWhere.date = dateFilter;
    }

    const [revenue, expenses] = await Promise.all([
      prisma.invoice.aggregate({
        where: revenueWhere,
        _sum: { paidAmount: true },
      }),
      prisma.expense.aggregate({
        where: expenseWhere,
        _sum: { amount: true },
      }),
    ]);

    const totalRevenue = revenue._sum.paidAmount || 0;
    const totalExpenses = expenses._sum.amount || 0;
    const profit = totalRevenue - totalExpenses;
    const margin = totalRevenue > 0 ? (profit / totalRevenue) * 100 : 0;

    res.json({
      success: true,
      data: {
        totalRevenue: Math.round(totalRevenue * 100) / 100,
        totalExpenses: Math.round(totalExpenses * 100) / 100,
        profit: Math.round(profit * 100) / 100,
        margin: Math.round(margin * 100) / 100,
      },
    });
  } catch (error) {
    next(error);
  }
}
