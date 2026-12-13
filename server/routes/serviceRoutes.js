import { Router } from 'express';
import validateObjectId from '../middleware/validateObjectId.js';
import {
  getServices,
  createService,
  pingService,
  pingAllServices,
  deleteService,
  clearAllData,
  seedSampleData,
} from '../controllers/serviceController.js';

const router = Router();

router.get('/', getServices);
router.post('/', createService);
router.post('/ping-all', pingAllServices);
router.post('/seed-sample', seedSampleData);
router.delete('/clear-all', clearAllData);
router.patch('/:id/ping', validateObjectId, pingService);
router.delete('/:id', validateObjectId, deleteService);

export default router;
