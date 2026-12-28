import express from 'express';
import { create, list, remove, update } from '../controllers/budgetController.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { validateBody, validateObjectId, validateQuery } from '../middleware/validate.js';
import { ROLES } from '../utils/constants.js';
import {
  budgetQuerySchema,
  createBudgetSchema,
  updateBudgetSchema,
} from '../validators/budgetValidators.js';

const router = express.Router();

router.use(authenticate, requireRole(ROLES.ADMIN));

router.post('/', validateBody(createBudgetSchema), create);
router.get('/', validateQuery(budgetQuerySchema), list);
router.get('/utilization', validateQuery(budgetQuerySchema), list);
router.patch('/:id', validateObjectId('id'), validateBody(updateBudgetSchema), update);
router.delete('/:id', validateObjectId('id'), remove);

export default router;
