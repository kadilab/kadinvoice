import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { getCompany, updateCompany, getCompanyUsers, uploadLogo, deleteLogo, uploadLogoDark, deleteLogoDark } from '../controllers/company.controller';
import { authenticate, authorize } from '../middlewares/auth';
import { validate } from '../middlewares/validate';
import { companySchema } from '../utils/validators';

// Configure multer for logo uploads
const uploadsDir = path.join(__dirname, '..', '..', 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `logo-${Date.now()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (_req, file, cb) => {
    const allowed = ['.png', '.jpg', '.jpeg', '.gif', '.svg', '.webp'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Format de fichier non supporté. Utilisez PNG, JPG, GIF, SVG ou WebP.'));
    }
  },
});

const router = Router();

router.use(authenticate);
router.get('/', getCompany);
router.put('/', authorize('ADMIN', 'SUPER_ADMIN'), validate(companySchema), updateCompany);
router.post('/logo', authorize('ADMIN', 'SUPER_ADMIN'), upload.single('logo'), uploadLogo);
router.delete('/logo', authorize('ADMIN', 'SUPER_ADMIN'), deleteLogo);
router.post('/logo-dark', authorize('ADMIN', 'SUPER_ADMIN'), upload.single('logo'), uploadLogoDark);
router.delete('/logo-dark', authorize('ADMIN', 'SUPER_ADMIN'), deleteLogoDark);
router.get('/users', authorize('ADMIN', 'SUPER_ADMIN'), getCompanyUsers);

export default router;
