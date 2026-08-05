import { Router } from "express";
import { prisma } from "../lib/prisma";
import { authenticate, authorize } from "../middleware/auth";
import { generarFactura, generarReporte } from "../lib/pdf";
import type { EstadoOrden } from "@repair-store/shared";

const router = Router();
router.use(authenticate);

router.get("/factura/:id", async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const orden = await prisma.orden.findFirst({
      where: { id, sucursalId: req.user!.sucursalId },
      include: {
        cliente: { select: { nombre: true, telefono: true, email: true } },
        items: { include: { repuesto: { select: { nombre: true } } } },
        pagos: { select: { monto: true, tipoPago: true } },
      },
    });
    if (!orden) return res.status(404).json({ error: "Orden no encontrada" });

    const buffer = await generarFactura(orden as never);
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="factura-${orden.numero}.pdf"`);
    res.send(buffer);
  } catch (err) {
    next(err);
  }
});

router.get("/reporte", async (req, res, next) => {
  try {
    const buffer = await generarReporte(req.user!.sucursalId);
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="reporte-${new Date().toISOString().slice(0, 7)}.pdf"`);
    res.send(buffer);
  } catch (err) {
    next(err);
  }
});

export default router;
