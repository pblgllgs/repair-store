import { spawn, type ChildProcess } from "child_process";
import { config } from "../config";

function pgEnv(): NodeJS.ProcessEnv {
  const url = new URL(config.databaseUrl);
  return {
    ...process.env,
    PGHOST: url.hostname,
    PGPORT: url.port || "5432",
    PGUSER: decodeURIComponent(url.username),
    PGPASSWORD: decodeURIComponent(url.password),
    PGDATABASE: url.pathname.replace(/^\//, ""),
  };
}

export function dbName(): string {
  return new URL(config.databaseUrl).pathname.replace(/^\//, "");
}

export function spawnPg(command: string, args: string[]): ChildProcess {
  return spawn(command, args, { env: pgEnv() });
}

export function runPg(command: string, args: string[]): Promise<{ code: number; stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawnPg(command, args);
    let stdout = "";
    let stderr = "";
    child.stdout?.on("data", (d) => (stdout += d));
    child.stderr?.on("data", (d) => (stderr += d));
    child.on("error", reject);
    child.on("close", (code) => resolve({ code: code ?? 1, stdout, stderr }));
  });
}
