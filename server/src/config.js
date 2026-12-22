import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';

// One .env file at the project root is shared by the server, scripts and client.
dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)) });

const isTest = process.env.NODE_ENV === 'test';

export const config = {
  isTest,
  port: Number(process.env.PORT || 4000),
  // Tests use their own database so they can never wipe real data.
  databaseUrl: isTest ? process.env.TEST_DATABASE_URL : process.env.DATABASE_URL,
  jwtSecret: process.env.JWT_SECRET || (isTest ? 'test-secret' : undefined),
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  timezone: process.env.APP_TIMEZONE || 'UTC',
};

if (!config.databaseUrl) throw new Error(isTest ? 'TEST_DATABASE_URL is not set (see .env.example)' : 'DATABASE_URL is not set (see .env.example)');
if (!config.jwtSecret) throw new Error('JWT_SECRET is not set (see .env.example)');
