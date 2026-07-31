import { Router } from 'express';
import { getRepositories } from '../controllers/repositories.controller.js';

const router = Router();

router.get('/repositories', getRepositories);

export default router;
