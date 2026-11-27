import cookieParser from 'cookie-parser';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import type { ViteDevServer } from 'vite';
import { attachUser } from './server/auth.ts';
import { db, initializeDatabase } from './server/db.ts';
import adminRouter from './server/routes/admin.ts';
import authRouter from './server/routes/auth.ts';
import interactionsRouter from './server/routes/interactions.ts';
import propertiesRouter from './server/routes/properties.ts';

function parseCliArg(flag: string, fallback: string): string {
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && process.argv[idx + 1]) {
    return process.argv[idx + 1];
  }
  const eqArg = process.argv.find((arg) => arg.startsWith(`${flag}=`));
  if (eqArg) {
    return eqArg.slice(flag.length + 1);
  }
  return fallback;
}

async function startServer() {
  initializeDatabase();

  const app = express();
  const httpServer = http.createServer(app);
  const port = Number(parseCliArg('--port', '3000')) || 3000;
  const host = parseCliArg('--host', '0.0.0.0');

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());
  app.use(attachUser);

  // Serve uploaded property images safely
  const uploadsPath = path.resolve(process.cwd(), 'uploads');
  if (!fs.existsSync(uploadsPath)) {
    fs.mkdirSync(uploadsPath, { recursive: true });
  }
  app.use('/uploads', express.static(uploadsPath));

  // API Routes
  app.use('/api/auth', authRouter);
  app.use('/api/properties', propertiesRouter);
  app.use('/api', interactionsRouter);
  app.use('/api/admin', adminRouter);

  // Error handler for multer & JSON errors
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    if (err) {
      res.status(400).json({ error: err.message || 'Request error.' });
      return;
    }
  });

  let viteServer: ViteDevServer | null = null;

  if (process.env.NODE_ENV !== 'production') {
    // Initialize Vite concurrently so port 3000 binds immediately on cold boot
    const viteReadyPromise: Promise<ViteDevServer> = import('vite').then(({ createServer }) =>
      createServer({
        server: {
          middlewareMode: true,
          allowedHosts: true,
          ws: false,
          hmr: false,
        },
        appType: 'spa',
      }).then((server) => {
        viteServer = server;
        return server;
      })
    );

    viteReadyPromise.catch((err) => {
      console.error('Failed to initialize Vite middleware:', err);
    });

    app.use((req, res, next) => {
      if (viteServer) {
        viteServer.middlewares(req, res, next);
        return;
      }
      viteReadyPromise
        .then((server) => server.middlewares(req, res, next))
        .catch(next);
    });
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(port, host, () => {
    console.log(`CampusStay running at http://${host}:${port}`);
  });

  const shutdown = () => {
    const finalize = () => {
      try {
        db.close();
      } catch {
        // ignore close error
      }
      process.exit(0);
    };

    httpServer.close(() => {
      if (viteServer) {
        viteServer.close().finally(finalize);
      } else {
        finalize();
      }
    });
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

startServer().catch((err) => {
  console.error('Failed to start CampusStay server:', err);
  process.exit(1);
});
