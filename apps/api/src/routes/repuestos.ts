import { Router } from "express";
import { movStockSchema, repuestoSchema } from "@repair-store/shared";
import { prisma } from "../lib/prisma";
import { validate } from "../middleware/validate";
import { authenticate, authorize } from "../middleware/auth";
import { mensajeStockBajo, waLink } from "../lib/notify";

const router = Router();
router.use(authenticate);

export type SeveridadStock = "CRITICO" | "BAJO";

export function severidadStock(repuesto: { stock: number; stockMinimo: number }): SeveridadStock {
  return repuesto.stock === 0 ? "CRITICO" : "BAJO";
}

function alertaRepuesto(r: { id: number; nombre: string; stock: number; stockMinimo: number }) {
  return {
    id: r.id,
    nombre: r.nombre,
    stock: r.stock,
    stockMinimo: r.stockMinimo,
    faltante: r.stockMinimo - r.stock,
    severidad: severidadStock(r),
  };
}

router.get("/", async (req, res, next) => {
  try {
    const repuestos = await prisma.repuesto.findMany({
      where: { sucursalId: req.user!.sucursalId },
      orderBy: { nombre: "asc" },
      include: { _count: { select: { movimientos: true } } },
    });
    res.json(repuestos);
  } catch (err) {
    next(err);
  }
});

router.get("/alertas", async (req, res, next) => {
  try {
    const repuestos = await prisma.repuesto.findMany({
      where: { sucursalId: req.user!.sucursalId, stock: { lte: prisma.repuesto.fields.stockMinimo } },
      orderBy: [{ stock: "asc" }, { nombre: "asc" }],
    });
    res.json(repuestos.map(alertaRepuesto));
  } catch (err) {
    next(err);
  }
});

router.post("/notificar-stock", async (req, res, next) => {
  try {
    const repuestos = await prisma.repuesto.findMany({
      where: { sucursalId: req.user!.sucursalId, stock: { lte: prisma.repuesto.fields.stockMinimo } },
      orderBy: [{ stock: "asc" }, { nombre: "asc" }],
    });
    if (repuestos.length === 0) {
      return res.status(400).json({ error: "No hay repuestos con stock bajo" });
    }
    const mensaje = mensajeStockBajo(repuestos.map(alertaRepuesto));
    const telefono = String(req.body?.telefono ?? "").replace(/\D/g, "");
    const link = telefono ? waLink(telefono, mensaje) : `https://wa.me/?text=${encodeURIComponent(mensaje)}`;
    res.json({ link, mensaje });
  } catch (err) {
    next(err);
  }
});

router.post("/", authorize("GERENTE", "ADMIN"), validate(repuestoSchema), async (req, res, next) => {
  try {
    const repuesto = await prisma.repuesto.create({
      data: { ...req.body, sucursalId: req.user!.sucursalId },
    });
    res.status(201).json(repuesto);
  } catch (err) {
    next(err);
  }
});

router.post(
  "/movimiento",
  authorize("GERENTE", "ADMIN", "TECNICO"),
  validate(movStockSchema),
  async (req, res, next) => {
    try {
      const { repuestoId, cantidad, tipo } = req.body;
      const result = await prisma.$transaction(async (tx) => {
        const repuesto = await tx.repuesto.findFirst({
          where: { id: repuestoId, sucursalId: req.user!.sucursalId },
        });
        if (!repuesto) throw new Error("Repuesto no encontrado");

        const delta = tipo === "INGRESO" ? cantidad : -cantidad;
        const nuevoStock = repuesto.stock + delta;
        if (nuevoStock < 0) throw new Error("Stock insuficiente");

        await tx.repuesto.update({
          where: { id: repuestoId },
          data: { stock: nuevoStock },
        });
        return tx.movimientoStock.create({
          data: {
            repuestoId,
            cantidad,
            tipo,
            usuarioId: req.user!.userId,
          },
        });
      });
      res.status(201).json(result);
    } catch (err: any) {
      if (err instanceof Error) return res.status(400).json({ error: err.message });
      next(err);
    }
  }
);

export default router;
