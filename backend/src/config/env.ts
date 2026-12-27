import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  PORT: z.coerce.number().default(5000),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  JWT_SECRET: z.string().min(16, 'JWT_SECRET must be at least 16 characters long'),
  JWT_EXPIRES_IN: z.string().default('1d'),
  APP_CRYPTO_SECRET: z.string().min(16, 'APP_CRYPTO_SECRET must be at least 16 characters long'),
  CLIENT_URL: z.string().default('http://localhost:3000'),
  UPLOAD_DIR: z.string().default('./storage'),
  MAX_FILE_SIZE_MB: z.coerce.number().default(25),
  GEMINI_API_KEY: z.string().optional().default(''),
  OPENROUTER_API_KEY: z.string().optional().default(''),
  OPENROUTER_BASE_URL: z.string().default('https://openrouter.ai/api/v1'),
  AI_PROVIDER: z.enum(['gemini', 'openrouter', 'local']).default('gemini'),
  AI_EMBEDDING_MODEL: z.string().default('gemini-embedding-001'),
  AI_CHAT_MODEL: z.string().default('gemini-2.5-flash'),
  VECTOR_STORAGE_PATH: z.string().default('./storage/vectors'),
  AI_AUDIT_LOG_PATH: z.string().default('./storage/logs/ai-audit.jsonl'),
  AUTO_DOC_SERVICE_URL: z.string().default('http://127.0.0.1:8000'),
  ALLOWED_GIT_HOSTS: z.string().default('github.com,gitlab.com,bitbucket.org'),
  RATE_LIMIT_ENABLED: z
    .preprocess((val) => (val === undefined ? true : val !== 'false' && val !== false), z.boolean())
    .default(true)
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('[Config Error] Invalid environment variables:');
  console.error(JSON.stringify(parsed.error.format(), null, 2));
  process.exit(1);
}

export const env = parsed.data;
export default env;
