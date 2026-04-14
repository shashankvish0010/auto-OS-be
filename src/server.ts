import 'dotenv/config';
import { config } from './configs';
import app from './app';
import logger from './utils/logger';
import { BrowserRuntimeService } from './services/browser.runtime.service';

const server = app.listen(config.port, () => {
  logger.info(`OS Kernel Active on Port: ${config.port} | Mode: ${config.nodeEnv}`);
});

// Handle unhandled rejections
process.on('unhandledRejection', (err: Error) => {
  logger.error('UNHANDLED REJECTION! 💥 Shutting down...');
  logger.error(`${err.name}: ${err.message}`);
  server.close(() => {
    process.exit(1);
  });
});

// Handle uncaught exceptions
process.on('uncaughtException', (err: Error) => {
  logger.error('UNCAUGHT EXCEPTION! 💥 Shutting down...');
  logger.error(`${err.name}: ${err.message}`);
  process.exit(1);
});

// Graceful shutdown — terminate orphaned Browserbase sessions
const gracefulShutdown = async (signal: string) => {
  logger.info(`${signal} received. Starting graceful shutdown...`);
  await BrowserRuntimeService.terminateAllSessions();
  server.close(() => {
    logger.info('HTTP server closed.');
    process.exit(0);
  });
  // Force exit after 10s if server.close() hangs
  setTimeout(() => process.exit(1), 10000).unref();
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));
