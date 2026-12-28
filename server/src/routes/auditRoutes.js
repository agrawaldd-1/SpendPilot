import express from 'express';
import { list } from '../controllers/auditController.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { ROLES } from '../utils/constants.js';

const router = express.Router();

router.get('/', authenticate, requireRole(ROLES.ADMIN), list);

export default router;
