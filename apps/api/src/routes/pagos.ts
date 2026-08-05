import { Router } from "express";
import type { EstadoPago } from "@repair-store/shared";
import { pagoSchema } from "@repair-store/shared";
import { prisma } from "../lib/prisma";
import { validate } from "../middleware/validate";
import { authenticate } from "../middleware/auth";

const router = Router();
router.use(authenticate);

router.get("/", async (req, res, next) => {
  try {
    const pagos = await prisma.pago.findMany({
      where: { orden: { sucursalId: req.user!.sucursalId } },
      orderBy: { creadoAt: "desc" },
      take: 100,
      include: {
        orden: {
          select: { id: true, numero: true, estado: true, cliente: { select: { nombre: true } } },
        },
        usuario: { select: { nombre: true } },
      },
    });
    res.json(pagos);
  } catch (err) {
    next(err);
  }
});

function estadoPago(total: number, pagado: number): EstadoPago {
  if (pagado >= total && total > 0) return "PAGADO";
  if (pagado > 0) return "PARCIAL";
  return "PENDIENTE";
}

router.post("/", validate(pagoSchema), async (req, res, next) => {
  try {
    const { ordenId, monto, tipoPago, metodo } = req.body;
    const sucursalId = req.user!.sucursalId;

    const pago = await prisma.$transaction(async (tx) => {
      const orden = await tx.orden.findFirst({
        where: { id: ordenId, sucursalId },
        include: { items: true, pagos: true },
      });
      if (!orden) throw new Error("Orden no encontrada");
      if (orden.estado === "CANCELADA") throw new Error("No se pueden registrar pagos en órdenes canceladas");

      const total = orden.items.reduce((s, i) => s + i.subtotal, 0) + orden.costoManoObra;
      const pagadoActual = orden.pagos.reduce((s, p) => s + p.monto, 0);
      const nuevoPagado = pagadoActual + monto;
      if (nuevoPagado > total + 0.001) {
        throw new Error("El pago supera el total de la orden");
      }

      const nuevoPago = await tx.pago.create({
        data: { ordenId, monto, tipoPago, metodo, usuarioId: req.user!.userId },
      });

      await tx.orden.update({
        where: { id: ordenId },
        data: { estadoPago: estadoPago(total, nuevoPagado) },
      });

      if (nuevoPagado >= total - 0.001) {
        await tx.transaccion.create({
          data: { sucursalId, monto: total, concepto: `Orden #${orden.numero}`, tipo: "INGRESO" },
        });
        const facturaExistente = await tx.factura.findFirst({ where: { ordenId } });
        if (!facturaExistente) {
          const ultima = await tx.factura.findFirst({ orderBy: { numero: "desc" }, select: { numero: true } });
          await tx.factura.create({
            data: { numero: (ultima?.numero ?? 0) + 1, ordenId, total },
          });
        }
      }

      return nuevoPago;
    });

    res.status(201).json(pago);
  } catch (err: any) {
    if (err instanceof Error) return res.status(400).json({ error: err.message });
    next(err);
  }
});

export default router;
