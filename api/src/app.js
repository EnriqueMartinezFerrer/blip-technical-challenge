import express from 'express';
import healthRoutes from './routes/health.routes.js';
import repositoriesRoutes from './routes/repositories.routes.js';
import { notFoundHandler } from './middlewares/not-found.js';
import { errorHandler } from './middlewares/error-handler.js';

export function createApp() {
  const app = express();

  app.use(healthRoutes);
  app.use('/api', repositoriesRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

const app = createApp();

export default app;
