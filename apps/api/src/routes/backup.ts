import { Router } from "express";
import { finished } from "stream/promises";
import { createWriteStream, unlinkSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { randomBytes } from "crypto";
import { authenticate } from "../middleware/auth";
import { runPg, spawnPg, dbName } from "../lib/backup";

const router = Router();
router.use(authenticate);

router.get("/export", (req, res, next) => {
  try {
    const fecha = new Date().toISOString().slice(0, 10);
    res.setHeader("Content-Type", "application/octet-stream");
    res.setHeader("Content-Disposition", `attachment; filename="repair-backup-${fecha}.dump"`);

    const child = spawnPg("pg_dump", ["--format=custom", "--no-owner"]);
    if (!child.stdout) return res.status(500).json({ error: "Error generando el respaldo" });
    child.stdout.pipe(res);
    child.on("error", (err) => {
      res.removeAllListeners("data");
      next(err);
    });
  } catch (err) {
    next(err);
  }
});

router.post("/restore", async (req, res, next) => {
  const archivo = join(tmpdir(), `restore-${randomBytes(6).toString("hex")}.dump`);
  try {
    const ws = createWriteStream(archivo);
    req.pipe(ws);
    await finished(ws);

    const drop = await runPg("psql", ["-c", "DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;"]);
    if (drop.code !== 0) {
      return res.status(500).json({ error: `No se pudo limpiar la base: ${drop.stderr}` });
    }

    const restore = await runPg("pg_restore", ["--no-owner", "--no-privileges", "-d", dbName(), archivo]);
    const restaurado = restore.code === 0 || restore.stderr.includes("transaction_timeout");
    if (!restaurado) {
      return res.status(500).json({ error: `La restauración falló: ${restore.stderr}` });
    }

    res.json({ ok: true, message: "Base de datos restaurada correctamente" });
  } catch (err: any) {
    next(err);
  } finally {
    try {
      unlinkSync(archivo);
    } catch {
      /* noop */
    }
  }
});

export default router;
