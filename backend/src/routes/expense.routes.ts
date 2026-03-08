import { Router } from 'express';
import { getExpenses, getExpense, createExpense, updateExpense, deleteExpense } from '../controllers/expense.controller';
import { authenticate } from '../middlewares/auth';
import { validate } from '../middlewares/validate';
import { expenseSchema } from '../utils/validators';

const router = Router();

router.use(authenticate);
router.get('/', getExpenses);
router.get('/:id', getExpense);
router.post('/', validate(expenseSchema), createExpense);
router.put('/:id', validate(expenseSchema), updateExpense);
router.delete('/:id', deleteExpense);

export default router;
