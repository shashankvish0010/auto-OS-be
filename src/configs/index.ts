import dotenv from 'dotenv';
import path from 'path';
import { Config } from '../interfaces/config.interface';

// Load environment variables based on NODE_ENV
const nodeEnv = process.env.NODE_ENV || 'development';
const envFile = nodeEnv === 'production' ? '.env.production' : '.env';

dotenv.config({ path: path.resolve(process.cwd(), envFile) });

export const config: Config = {
  port: parseInt(process.env.PORT || '3000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  appName: process.env.APP_NAME || 'aizen-os-be',
  triggerSecretKey: process.env.TRIGGER_SECRET_KEY || '',
};

export { aiProvider } from './ai.provider';
export type { AIProviderConfig, AIProviderType } from './ai.provider';
