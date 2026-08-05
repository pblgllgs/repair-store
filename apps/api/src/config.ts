import "dotenv/config";

export const config = {
  port: Number(process.env.PORT ?? 4000),
  jwtSecret: process.env.JWT_SECRET ?? "dev-secret",
  corsOrigin: process.env.CORS_ORIGIN ?? "*",
  nodeEnv: process.env.NODE_ENV ?? "development",
  publicUrl: (process.env.PUBLIC_URL ?? "http://localhost:8080").replace(/\/$/, ""),
  databaseUrl: process.env.DATABASE_URL ?? "",
};
