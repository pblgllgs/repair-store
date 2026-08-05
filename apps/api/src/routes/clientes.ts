import { Router } from "express";
import { clienteSchema } from "@repair-store/shared";
import { prisma } from "../lib/prisma";
import { validate } from "../middleware/validate";
import { authenticate } from "../middleware/auth";
import { infoGarantia } from "../lib/garantia";

const router = Router();
router.use(authenticate);

router.get("/", async (req, res, next) => {
  try {
    const clientes = await prisma.cliente.findMany({
      where: { sucursalId: req.user!.sucursalId },
      orderBy: { creadoAt: "desc" },
      include: { _count: { select: { ordenes: true } } },
    });
    res.json(clientes);
  } catch (err) {
    next(err);
  }
});

router.get("/:id", async (req, res, next) => {
  try {
    const cliente = await prisma.cliente.findFirst({
      where: { id: Number(req.params.id), sucursalId: req.user!.sucursalId },
      include: { ordenes: { include: { items: true, pagos: true } } },
    });
    if (!cliente) return res.status(404).json({ error: "Cliente no encontrado" });
    res.json(cliente);
  } catch (err) {
    next(err);
  }
});

router.post("/", validate(clienteSchema), async (req, res, next) => {
  try {
    const cliente = await prisma.cliente.create({
      data: { ...req.body, sucursalId: req.user!.sucursalId },
    });
    res.status(201).json(cliente);
  } catch (err) {
    next(err);
  }
});

router.get("/:id/historial", async (req, res, next) => {
  try {
    const cliente = await prisma.cliente.findFirst({
      where: { id: Number(req.params.id), sucursalId: req.user!.sucursalId },
      select: {
        id: true,
        nombre: true,
        telefono: true,
        email: true,
        direccion: true,
        creadoAt: true,
      },
    });
    if (!cliente) return res.status(404).json({ error: "Cliente no encontrado" });

    const [ordenes, repuestosUsados, totalGastado] = await Promise.all([
      prisma.orden.findMany({
        where: { clienteId: cliente.id },
        orderBy: { creadoAt: "desc" },
        include: {
          tecnico: { select: { nombre: true } },
          items: { include: { repuesto: { select: { nombre: true } } } },
          pagos: true,
          fallas: true,
        },
      }),
      prisma.itemOrden.aggregate({
        where: { orden: { clienteId: cliente.id } },
        _sum: { cantidad: true },
      }),
      prisma.pago.aggregate({
        where: { orden: { clienteId: cliente.id } },
        _sum: { monto: true },
      }),
    ]);

    const ordenesEnriquecidas = ordenes.map((o) => ({
      ...o,
      total:
        o.items.reduce((sum, i) => sum + i.subtotal, 0) +
        o.costoManoObra,
      pagado: o.pagos.reduce((sum, p) => sum + p.monto, 0),
      garantia: infoGarantia(o),
    }));

    res.json({
      cliente,
      totalOrdenes: ordenes.length,
      totalGastado: totalGastado._sum.monto ?? 0,
      repuestosConsumidos: repuestosUsados._sum.cantidad ?? 0,
      ordenesActivas: ordenes.filter((o) => ["RECIBIDO", "EN_REPARACION", "ESPERANDO_REPUESTO", "LISTO"].includes(o.estado)).length,
      garantiasActivas: ordenes.filter((o) => infoGarantia(o).estado === "ACTIVA").length,
      reincidenciasGarantia: ordenes.filter((o) => o.usaGarantia).length,
      ordenes: ordenesEnriquecidas,
    });
  } catch (err) {
    next(err);
  }
});

router.patch("/:id", validate(clienteSchema), async (req, res, next) => {
  try {
    const cliente = await prisma.cliente.update({
      where: { id: Number(req.params.id) },
      data: req.body,
    });
    res.json(cliente);
  } catch (err) {
    next(err);
  }
});

export default router;
