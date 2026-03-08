import { Router } from 'express';
import { getInvoices, getInvoice, createInvoice, updateInvoice, updateInvoiceStatus, addPayment, deleteInvoice } from '../controllers/invoice.controller';
import { authenticate, AuthRequest } from '../middlewares/auth';
import { validate } from '../middlewares/validate';
import { invoiceSchema, paymentSchema } from '../utils/validators';
import prisma from '../utils/prisma';
import { generateInvoicePDF } from '../services/pdf.service';
import { NotFoundError } from '../utils/errors';
import { Response, NextFunction } from 'express';

const router = Router();

router.use(authenticate);
router.get('/', getInvoices);
router.get('/:id', getInvoice);
router.get('/:id/pdf', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const invoice = await prisma.invoice.findFirst({
      where: { id: req.params.id, companyId: req.user!.companyId },
      include: {
        client: true,
        company: true,
        items: true,
      },
    });
    if (!invoice) throw new NotFoundError('Facture introuvable');

    await generateInvoicePDF({
      invoice,
      company: invoice.company,
      client: invoice.client,
      items: invoice.items,
    }, res);
  } catch (error) {
    next(error);
  }
});
router.post('/', validate(invoiceSchema), createInvoice);
router.put('/:id', validate(invoiceSchema), updateInvoice);
router.patch('/:id/status', updateInvoiceStatus);
router.post('/:id/payments', validate(paymentSchema), addPayment);
router.delete('/:id', deleteInvoice);

export default router;
