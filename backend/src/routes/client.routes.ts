import { Router } from 'express';
import { getClients, getClient, createClient, updateClient, deleteClient } from '../controllers/client.controller';
import { authenticate } from '../middlewares/auth';
import { validate } from '../middlewares/validate';
import { clientSchema } from '../utils/validators';

const router = Router();

router.use(authenticate);
router.get('/', getClients);
router.get('/:id', getClient);
router.post('/', validate(clientSchema), createClient);
router.put('/:id', validate(clientSchema), updateClient);
router.delete('/:id', deleteClient);

export default router;
