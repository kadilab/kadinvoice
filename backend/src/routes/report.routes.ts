import { Router } from 'express';
import { getSalesReport, getStockReport, getTaxReport, getProfitReport } from '../controllers/report.controller';
import { authenticate } from '../middlewares/auth';

const router = Router();

router.use(authenticate);
router.get('/sales', getSalesReport);
router.get('/stock', getStockReport);
router.get('/tax', getTaxReport);
router.get('/profit', getProfitReport);

export default router;
