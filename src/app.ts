import express, { Application } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { errorMiddleware } from './middlewares/error.middleware';
import { AppError } from './utils/AppError';
import logger from './utils/logger';

import routes from './routes/versionRouter';

class App {
  public app: Application;

  constructor() {
    this.app = express();
    this.setupMiddlewares();
    this.setupRoutes();
    this.setupErrorHandling();
  }

  private setupMiddlewares(): void {
    this.app.use(helmet());

    const allowedOrigins = process.env.ALLOWED_ORIGINS
      ? process.env.ALLOWED_ORIGINS.split(',')
      : [];

    this.app.use(cors({
      origin: (origin, callback) => {
        // Allow server-to-server calls (no Origin header) and configured origins only
        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true);
        } else {
          callback(new Error(`CORS: origin '${origin}' is not allowed`));
        }
      },
      credentials: true,
    }));

    this.app.use(express.json());
    this.app.use(express.urlencoded({ extended: true }));

    // Morgan integration with Winston
    const morganFormat = process.env.NODE_ENV === 'development' ? 'dev' : 'combined';
    this.app.use(
      morgan(morganFormat, {
        stream: {
          write: (message) => logger.http(message.trim()),
        },
      })
    );
  }

  private setupRoutes(): void {
    // API Routes
    this.app.use('/api/v1', routes);

    this.app.get('/', (req, res) => {
      res.json({ message: 'Welcome to Aizen OS Backend API' });
    });

    // Handle 404
    this.app.use((req, res, next) => {
      next(new AppError(`Can't find ${req.originalUrl} on this server!`, 404));
    });
  }

  private setupErrorHandling(): void {
    this.app.use(errorMiddleware);
  }
}

export default new App().app;
