import express from "express";
import cors from "cors";
import { config } from "./config";
import pdfRouter from "./routes/pdf";
import exportRouter from "./routes/export";
import authRouter from "./routes/auth";
import sucursalesRouter from "./routes/sucursales";
import usuariosRouter from "./routes/usuarios";
import clientesRouter from "./routes/clientes";
import repuestosRouter from "./routes/repuestos";
import ordenesRouter from "./routes/ordenes";
import pagosRouter from "./routes/pagos";
import dashboardRouter from "./routes/dashboard";
import publicRouter from "./routes/public";
import backupRouter from "./routes/backup";
import { errorHandler, notFound } from "./middleware/error";

export function createApp() {
  const app = express();

  app.use(cors({ origin: config.corsOrigin.split(",") }));
  app.use(express.json());

  app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
  app.use("/api/auth", authRouter);
  app.use("/api/sucursales", sucursalesRouter);
  app.use("/api/usuarios", usuariosRouter);
  app.use("/api/clientes", clientesRouter);
  app.use("/api/repuestos", repuestosRouter);
  app.use("/api/ordenes", ordenesRouter);
  app.use("/api/pagos", pagosRouter);
  app.use("/api/dashboard", dashboardRouter);
  app.use("/api/pdf", pdfRouter);
  app.use("/api/export", exportRouter);
  app.use("/api/public", publicRouter);
  app.use("/api/backup", backupRouter);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
