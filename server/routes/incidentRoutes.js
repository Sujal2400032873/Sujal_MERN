import { Router } from 'express';
import validateObjectId from '../middleware/validateObjectId.js';
import {
  getIncidents,
  createIncident,
  updateIncident,
} from '../controllers/incidentController.js';

const router = Router();

router.get('/', getIncidents);
router.post('/', createIncident);
router.patch('/:id/update', validateObjectId, updateIncident);

export default router;
