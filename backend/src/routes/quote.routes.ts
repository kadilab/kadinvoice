import { Router } from 'express';
import { getQuotes, getQuote, createQuote, updateQuote, updateQuoteStatus, convertQuoteToInvoice, deleteQuote } from '../controllers/quote.controller';
import { authenticate, AuthRequest } from '../middlewares/auth';
import { validate } from '../middlewares/validate';
import { quoteSchema } from '../utils/validators';
import prisma from '../utils/prisma';
import { generateQuotePDF } from '../services/pdf.service';
import { NotFoundError } from '../utils/errors';
import { Response, NextFunction } from 'express';

const router = Router();

router.use(authenticate);
router.get('/', getQuotes);
router.get('/:id', getQuote);
router.get('/:id/pdf', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const quote = await prisma.quote.findFirst({
      where: { id: req.params.id, companyId: req.user!.companyId },
      include: {
        client: true,
        company: true,
        items: true,
      },
    });
    if (!quote) throw new NotFoundError('Devis introuvable');

    await generateQuotePDF({
      quote,
      company: quote.company,
      client: quote.client,
      items: quote.items,
    }, res);
  } catch (error) {
    next(error);
  }
});
router.post('/', validate(quoteSchema), createQuote);
router.put('/:id', validate(quoteSchema), updateQuote);
router.patch('/:id/status', updateQuoteStatus);
router.post('/:id/convert', convertQuoteToInvoice);
router.delete('/:id', deleteQuote);

export default router;
