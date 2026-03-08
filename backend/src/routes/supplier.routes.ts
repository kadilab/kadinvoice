import { Router } from 'express';
import { getSuppliers, createSupplier, updateSupplier, deleteSupplier } from '../controllers/supplier.controller';
import { authenticate } from '../middlewares/auth';
import { validate } from '../middlewares/validate';
import { supplierSchema } from '../utils/validators';

const router = Router();

router.use(authenticate);
router.get('/', getSuppliers);
router.post('/', validate(supplierSchema), createSupplier);
router.put('/:id', validate(supplierSchema), updateSupplier);
router.delete('/:id', deleteSupplier);

export default router;
