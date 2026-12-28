import express from 'express';
import { create, list, updateStatus } from '../controllers/teamController.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { validateBody, validateObjectId } from '../middleware/validate.js';
import { ROLES } from '../utils/constants.js';
import { createEmployeeSchema, updateEmployeeStatusSchema } from '../validators/teamValidators.js';

const router = express.Router();

router.use(authenticate, requireRole(ROLES.ADMIN));

router.get('/', list);
router.post('/', validateBody(createEmployeeSchema), create);
router.patch(
  '/:id/status',
  validateObjectId('id'),
  validateBody(updateEmployeeStatusSchema),
  updateStatus
);

export default router;
