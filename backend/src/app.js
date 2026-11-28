import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { env } from './config/env.js';
import routes from './routes/index.js';
import { apiLimiter, csrfGuard } from './middleware/security.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  if (env.trustProxy) app.set('trust proxy', env.trustProxy);

  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:'],
        connectSrc: ["'self'"],
        upgradeInsecureRequests: env.production ? [] : null,
      },
    },
    referrerPolicy: { policy: 'no-referrer' },
  }));

  app.use('/api', cors({ origin: env.corsOrigins, credentials: true }));
  app.use('/api', apiLimiter);
  app.use('/api', express.json({ limit: '100kb' }));
  app.use('/api', (_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  app.use('/api', csrfGuard);
  app.use('/api', routes);
  app.use('/api', notFoundHandler);

  // Production: serve the built frontend from the same origin.
  const dist = fileURLToPath(new URL('../../frontend/dist', import.meta.url));
  if (existsSync(dist)) app.use(express.static(dist));

  app.use(errorHandler);
  return app;
}
