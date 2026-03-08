import { Router } from 'express';
import { getProducts, getProduct, createProduct, updateProduct, deleteProduct, getLowStockProducts } from '../controllers/product.controller';
import { authenticate } from '../middlewares/auth';
import { validate } from '../middlewares/validate';
import { productSchema } from '../utils/validators';

const router = Router();

router.use(authenticate);
router.get('/low-stock', getLowStockProducts);
router.get('/', getProducts);
router.get('/:id', getProduct);
router.post('/', validate(productSchema), createProduct);
router.put('/:id', validate(productSchema), updateProduct);
router.delete('/:id', deleteProduct);

export default router;
