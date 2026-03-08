import { Router } from 'express';
import { getStockMovements, createStockMovement } from '../controllers/stock.controller';
import { authenticate } from '../middlewares/auth';
import { validate } from '../middlewares/validate';
import { stockMovementSchema } from '../utils/validators';

const router = Router();

router.use(authenticate);
router.get('/', getStockMovements);
router.post('/', validate(stockMovementSchema), createStockMovement);

export default router;
