import { Router } from "express";
import { prisma } from "../lib/prisma";
import { authenticate } from "../middleware/auth";
import { toCSV } from "../lib/export";

const router = Router();
router.use(authenticate);

function totalOrden(costoManoObra: number, items: { subtotal: number }[]): number {
  return items.reduce((s, i) => s + i.subtotal, 0) + costoManoObra;
}

router.get("/ordenes", async (req, res, next) => {
  try {
    const ordenes = await prisma.orden.findMany({
      where: { sucursalId: req.user!.sucursalId },
      orderBy: { creadoAt: "desc" },
      include: {
        cliente: { select: { nombre: true, telefono: true } },
        tecnico: { select: { nombre: true } },
        items: { include: { repuesto: { select: { nombre: true } } } },
        pagos: { select: { monto: true } },
      },
    });

    const rows: string[][] = [
      ["Número", "Estado", "Estado Pago", "Descripción", "Diagnóstico", "Mano de Obra", "Total", "Pagado", "Deuda", "Cliente", "Teléfono", "Técnico", "Recibida", "Entregada"],
      ...ordenes.map((o) => {
        const total = totalOrden(o.costoManoObra, o.items);
        const pagado = o.pagos.reduce((s, p) => s + p.monto, 0);
        const deuda = total - pagado;
        return [
          String(o.numero),
          o.estado,
          o.estadoPago,
          o.descripcion,
          o.diagnostico ?? "",
          String(o.costoManoObra),
          String(total),
          String(pagado),
          String(deuda),
          o.cliente.nombre,
          o.cliente.telefono,
          o.tecnico?.nombre ?? "",
          o.creadoAt.toISOString(),
          o.entregadoEn ? o.entregadoEn.toISOString() : "",
        ];
      }),
    ];

    const csv = toCSV(rows);
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="ordenes-${new Date().toISOString().slice(0, 7)}.csv"`);
    res.send(csv);
  } catch (err) {
    next(err);
  }
});

router.get("/clientes", async (req, res, next) => {
  try {
    const clientes = await prisma.cliente.findMany({
      where: { sucursalId: req.user!.sucursalId },
      orderBy: { creadoAt: "desc" },
      include: { _count: { select: { ordenes: true } } },
    });

    const rows: string[][] = [
      ["Nombre", "Teléfono", "Email", "Dirección", "Órdenes", "Creado"],
      ...clientes.map((c) => [
        c.nombre,
        c.telefono ?? "",
        c.email ?? "",
        c.direccion ?? "",
        String(c._count.ordenes),
        c.creadoAt.toISOString(),
      ]),
    ];

    const csv = toCSV(rows);
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="clientes-${new Date().toISOString().slice(0, 7)}.csv"`);
    res.send(csv);
  } catch (err) {
    next(err);
  }
});

router.get("/repuestos", async (req, res, next) => {
  try {
    const repuestos = await prisma.repuesto.findMany({
      where: { sucursalId: req.user!.sucursalId },
      orderBy: { nombre: "asc" },
      include: { _count: { select: { movimientos: true } } },
    });

    const rows: string[][] = [
      ["Nombre", "Descripción", "Precio Compra", "Precio Venta", "Stock", "Stock Mínimo", "Movimientos"],
      ...repuestos.map((r) => [
        r.nombre,
        r.descripcion ?? "",
        String(r.precioCompra),
        String(r.precioVenta),
        String(r.stock),
        String(r.stockMinimo),
        String(r._count.movimientos),
      ]),
    ];

    const csv = toCSV(rows);
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="repuestos-${new Date().toISOString().slice(0, 7)}.csv"`);
    res.send(csv);
  } catch (err) {
    next(err);
  }
});

export default router;
