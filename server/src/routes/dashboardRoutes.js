import express from 'express';
import { exportCsv, spendingReport, summary } from '../controllers/dashboardController.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { ROLES } from '../utils/constants.js';

const router = express.Router();

router.use(authenticate);

router.get('/dashboard/summary', summary);
router.get('/reports/spending', requireRole(ROLES.ADMIN), spendingReport);
router.get('/reports/export', requireRole(ROLES.ADMIN), exportCsv);

export default router;
