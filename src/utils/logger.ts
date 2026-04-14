import winston from 'winston';

// Define log levels for OS prioritization
const levels = {
  error: 0,
  warn: 1,
  info: 2,
  http: 3,
  debug: 4,
};

// Colors for terminal readability
const colors = {
  error: 'red',
  warn: 'yellow',
  info: 'green',
  http: 'magenta',
  debug: 'cyan',
};

winston.addColors(colors);

// Custom Human-Readable format for Terminal
const consoleFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss:ms' }),
  winston.format.colorize({ all: true }),
  winston.format.printf(
    (info) => {
      const { timestamp, level, message, ...meta } = info;
      let log = `${timestamp} [${level}]: ${message}`;

      // If there's extra metadata (objects), print them on a new line with nice indentation
      if (Object.keys(meta).length > 0) {
        log += `\n${JSON.stringify(meta, null, 2)}`;
      }
      return log;
    }
  ),
);

// High-Performance JSON format for Cloud Audits / Logs files
const fileFormat = winston.format.combine(
  winston.format.timestamp(),
  winston.format.json()
);

const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || (process.env.NODE_ENV === 'development' ? 'debug' : 'info'),
  levels,
  transports: [
    // 1. Terminal Output (Human readable)
    new winston.transports.Console({
      format: consoleFormat
    }),

    // 2. Persistent Logs (Only if not in Trigger.dev environment)
    ...(process.env.TRIGGER_RUNNER
      ? []
      : [
          new winston.transports.File({
            filename: 'logs/error.log',
            level: 'error',
            format: fileFormat,
          }),
          new winston.transports.File({
            filename: 'logs/all.log',
            format: fileFormat,
          }),
        ]),
  ] as winston.transport[],
});

export { logger };
export default logger;
