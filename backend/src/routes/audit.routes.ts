import { Router } from 'express';
import { getAuditLogs } from '../controllers/audit.controller';
import { authenticate, authorize } from '../middlewares/auth';

const router = Router();

router.use(authenticate);
router.get('/', authorize('ADMIN', 'SUPER_ADMIN'), getAuditLogs);

export default router;
