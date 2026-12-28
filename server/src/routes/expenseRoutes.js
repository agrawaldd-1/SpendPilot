import express from 'express';
import {
  approve,
  create,
  getOne,
  list,
  reject,
  remove,
  update,
} from '../controllers/expenseController.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { validateBody, validateObjectId, validateQuery } from '../middleware/validate.js';
import { ROLES } from '../utils/constants.js';
import {
  createExpenseSchema,
  listExpensesQuerySchema,
  rejectExpenseSchema,
  updateExpenseSchema,
} from '../validators/expenseValidators.js';

const router = express.Router();

router.use(authenticate);

router.post('/', validateBody(createExpenseSchema), create);
router.get('/', validateQuery(listExpensesQuerySchema), list);
router.get('/:id', validateObjectId('id'), getOne);
router.patch('/:id', validateObjectId('id'), validateBody(updateExpenseSchema), update);
router.delete('/:id', validateObjectId('id'), remove);
router.patch('/:id/approve', validateObjectId('id'), requireRole(ROLES.ADMIN), approve);
router.patch(
  '/:id/reject',
  validateObjectId('id'),
  requireRole(ROLES.ADMIN),
  validateBody(rejectExpenseSchema),
  reject
);

export default router;
