import { Router } from "express";
import { randomBytes } from "crypto";
import type { EstadoOrden } from "@repair-store/shared";
import { cambioEstadoSchema, fallaSchema, ordenSchema } from "@repair-store/shared";
import { prisma } from "../lib/prisma";
import { validate } from "../middleware/validate";
import { authenticate } from "../middleware/auth";
import { mensajeOrden, waLink } from "../lib/notify";
import { infoGarantia } from "../lib/garantia";

const router = Router();
router.use(authenticate);

function nuevoCodigo(): string {
  return randomBytes(6).toString("hex").toUpperCase();
}

const TRANSICIONES: Record<EstadoOrden, EstadoOrden[]> = {
  RECIBIDO: ["EN_REPARACION", "ESPERANDO_REPUESTO", "CANCELADA"],
  EN_REPARACION: ["ESPERANDO_REPUESTO", "LISTO", "CANCELADA"],
  ESPERANDO_REPUESTO: ["EN_REPARACION", "CANCELADA"],
  LISTO: ["ENTREGADO"],
  ENTREGADO: [],
  CANCELADA: [],
};

async function nextNumero(tx: any, sucursalId: number): Promise<number> {
  const ultima = await tx.orden.findFirst({
    where: { sucursalId },
    orderBy: { numero: "desc" },
    select: { numero: true },
  });
  return (ultima?.numero ?? 0) + 1;
}

function totalOrden(orden: {
  costoManoObra: number;
  items: { subtotal: number }[];
}): number {
  const items = orden.items.reduce((sum, i) => sum + i.subtotal, 0);
  return items + orden.costoManoObra;
}

router.get("/", async (req, res, next) => {
  try {
    const { estado, clienteId } = req.query;
    const where: Record<string, unknown> = { sucursalId: req.user!.sucursalId };
    if (estado) where.estado = estado;
    if (clienteId) where.clienteId = Number(clienteId);

    const ordenes = await prisma.orden.findMany({
      where,
      orderBy: { creadoAt: "desc" },
      include: {
        cliente: { select: { nombre: true, telefono: true } },
        tecnico: { select: { nombre: true } },
        items: { include: { repuesto: { select: { nombre: true } } } },
        pagos: true,
      },
    });

    res.json(
      ordenes.map((o) => ({
        ...o,
        total: totalOrden(o),
        pagado: o.pagos.reduce((sum, p) => sum + p.monto, 0),
      }))
    );
  } catch (err) {
    next(err);
  }
});

router.get("/:id", async (req, res, next) => {
  try {
    const orden = await prisma.orden.findFirst({
      where: { id: Number(req.params.id), sucursalId: req.user!.sucursalId },
      include: {
        cliente: true,
        tecnico: { select: { nombre: true } },
        items: { include: { repuesto: { select: { nombre: true } } } },
        pagos: { include: { usuario: { select: { nombre: true } } } },
        fallas: { orderBy: { creadoAt: "desc" } },
      },
    });
    if (!orden) return res.status(404).json({ error: "Orden no encontrada" });

    const anteriores = await prisma.orden.findMany({
      where: {
        clienteId: orden.clienteId,
        id: { not: orden.id },
        entregadoEn: { not: null },
      },
      orderBy: { entregadoEn: "desc" },
      take: 50,
      select: {
        id: true,
        numero: true,
        descripcion: true,
        garantia: true,
        estado: true,
        entregadoEn: true,
        usaGarantia: true,
      },
    });
    const descripcionNorm = orden.descripcion.trim().toLowerCase();
    const reincidencias = anteriores
      .filter((a) => a.descripcion.trim().toLowerCase() === descripcionNorm)
      .slice(0, 5)
      .map((a) => ({
        id: a.id,
        numero: a.numero,
        descripcion: a.descripcion,
        entregadoEn: a.entregadoEn,
        garantia: a.garantia,
        usaGarantia: a.usaGarantia,
        garantiaInfo: infoGarantia(a),
      }));

    res.json({
      ...orden,
      total: totalOrden(orden),
      garantiaInfo: infoGarantia(orden),
      reincidencias,
    });
  } catch (err) {
    next(err);
  }
});

router.post("/", validate(ordenSchema), async (req, res, next) => {
  try {
    const { clienteId, descripcion, diagnostico, fallaReportada, costoManoObra, garantia, items, usaGarantia } = req.body;
    const sucursalId = req.user!.sucursalId;

    const orden = await prisma.$transaction(async (tx) => {
      const cliente = await tx.cliente.findFirst({ where: { id: clienteId, sucursalId } });
      if (!cliente) throw new Error("Cliente no encontrado");

      const itemsData = [];
      for (const item of items) {
        const repuesto = await tx.repuesto.findFirst({
          where: { id: item.repuestoId, sucursalId },
        });
        if (!repuesto) throw new Error(`Repuesto id ${item.repuestoId} no encontrado`);
        if (repuesto.stock < item.cantidad) {
          throw new Error(`Stock insuficiente de "${repuesto.nombre}"`);
        }
        await tx.repuesto.update({
          where: { id: repuesto.id },
          data: { stock: { decrement: item.cantidad } },
        });
        await tx.movimientoStock.create({
          data: {
            repuestoId: repuesto.id,
            tipo: "EGRESO",
            cantidad: item.cantidad,
            usuarioId: req.user!.userId,
          },
        });
        itemsData.push({
          repuestoId: repuesto.id,
          cantidad: item.cantidad,
          precioUnitario: item.precioUnitario,
          subtotal: item.cantidad * item.precioUnitario,
        });
      }

      return tx.orden.create({
        data: {
          numero: await nextNumero(tx, sucursalId),
          clienteId,
          sucursalId,
          descripcion,
          diagnostico,
          costoManoObra,
          garantia,
          tecnicoId: req.user!.rol === "TECNICO" ? req.user!.userId : undefined,
          codigoSeguimiento: nuevoCodigo(),
          contactoTelefono: cliente.telefono,
          usaGarantia: Boolean(usaGarantia),
          items: { create: itemsData },
          fallas: fallaReportada
            ? { create: { tipo: "REPORTADA", descripcion: fallaReportada } }
            : undefined,
        },
        include: { items: true },
      });
    });

    res.status(201).json(orden);
  } catch (err: any) {
    if (err instanceof Error) return res.status(400).json({ error: err.message });
    next(err);
  }
});

router.patch("/:id/estado", validate(cambioEstadoSchema), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { estado } = req.body;
    const sucursalId = req.user!.sucursalId;

    const orden = await prisma.$transaction(async (tx) => {
      const actual = await tx.orden.findFirst({ where: { id, sucursalId }, include: { items: true } });
      if (!actual) throw new Error("Orden no encontrada");

      const permitidos = TRANSICIONES[actual.estado];
      if (!permitidos.includes(estado)) {
        throw new Error(`No se puede pasar de "${actual.estado}" a "${estado}"`);
      }

      const data: Record<string, unknown> = { estado };
      if (estado === "ENTREGADO") data.entregadoEn = new Date();
      if (estado === "CANCELADA") {
        for (const item of actual.items) {
          await tx.repuesto.update({
            where: { id: item.repuestoId },
            data: { stock: { increment: item.cantidad } },
          });
        }
      }

      return tx.orden.update({ where: { id }, data });
    });

    res.json(orden);
  } catch (err: any) {
    if (err instanceof Error) return res.status(400).json({ error: err.message });
    next(err);
  }
});

router.post("/:id/fallas", validate(fallaSchema), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const orden = await prisma.orden.findFirst({ where: { id, sucursalId: req.user!.sucursalId } });
    if (!orden) return res.status(404).json({ error: "Orden no encontrada" });

    const falla = await prisma.falla.create({
      data: { ordenId: id, tipo: req.body.tipo, descripcion: req.body.descripcion },
    });
    res.status(201).json(falla);
  } catch (err) {
    next(err);
  }
});

router.post("/:id/notificar-wa", async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const orden = await prisma.orden.findFirst({
      where: { id, sucursalId: req.user!.sucursalId },
      include: { cliente: { select: { telefono: true } } },
    });
    if (!orden) return res.status(404).json({ error: "Orden no encontrada" });

    const telefono = orden.contactoTelefono || orden.cliente.telefono;
    if (!telefono) return res.status(400).json({ error: "La orden no tiene teléfono de contacto" });

    const texto = mensajeOrden(orden);
    res.json({ link: waLink(telefono, texto), mensaje: texto, telefono });
  } catch (err) {
    next(err);
  }
});

export default router;
