import express from 'express';
import {
  createPersonalToken,
  getIntegrationStatus,
  revokeToken,
} from '../controllers/integrationController.js';
import { authenticate } from '../middleware/auth.js';
import { validateObjectId } from '../middleware/validate.js';

const router = express.Router();

router.use(authenticate);

router.get('/status', getIntegrationStatus);
router.post('/tokens', createPersonalToken);
router.delete('/tokens/:id', validateObjectId('id'), revokeToken);

export default router;
