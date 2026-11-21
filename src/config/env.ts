import "dotenv/config";
import { z } from "zod";

export const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(3000),
  MONGODB_URI: z.string().min(1).default("mongodb://localhost:27017"),
  MONGODB_DB: z.string().min(1).default("roles"),
  OPEN_METEO_BASE_URL: z
    .string()
    .url()
    .default("https://api.open-meteo.com/v1"),
  WEATHER_CACHE_TTL_SECONDS: z.coerce
    .number()
    .int()
    .nonnegative()
    .default(3600),
  DUPLICATE_RADIUS_METERS: z.coerce.number().int().nonnegative().default(100),
});

export type Env = z.infer<typeof envSchema>;

export function getEnv(): Env {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const formatted = parsed.error.flatten().fieldErrors;
    throw new Error(
      `Invalid environment variables: ${JSON.stringify(formatted, null, 2)}`,
    );
  }
  return parsed.data;
}

export const env: Env = new Proxy({} as Env, {
  get(_target, prop: string) {
    const current = getEnv();
    return current[prop as keyof Env];
  },
});
