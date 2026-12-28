import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  MONGODB_URI: z.string().min(1, 'MONGODB_URI is required').optional(),
  JWT_SECRET: z.string().min(16, 'JWT_SECRET must be at least 16 characters'),
  JWT_EXPIRES_IN: z.string().default('1d'),
  CLIENT_URL: z.string().default('http://localhost:5173'),
  PUBLIC_BASE_URL: z.string().default('http://localhost:5000'),
  MCP_ENABLED: z
    .string()
    .default('true')
    .transform((v) => v === 'true'),
  MCP_SERVER_NAME: z.string().default('spendpilot'),
  MCP_SERVER_VERSION: z.string().default('1.0.0'),
  MCP_TRUSTED_CIMD_HOSTS: z
    .string()
    .default('claude.ai,www.claude.ai,claude.com,anthropic.com'),
  DEMO_ADMIN_EMAIL: z.string().email().optional(),
  DEMO_ADMIN_PASSWORD: z.string().min(8).optional(),
  DEMO_EMPLOYEE_EMAIL: z.string().email().optional(),
  DEMO_EMPLOYEE_PASSWORD: z.string().min(8).optional(),
});

const parsed = envSchema.safeParse({
  ...process.env,
  JWT_SECRET:
    process.env.JWT_SECRET ||
    (process.env.NODE_ENV === 'test' ? 'test_jwt_secret_key_for_vitest_runs_only' : undefined),
});

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
