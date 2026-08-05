import { Router } from "express";
import { prisma } from "../lib/prisma";
import { authenticate } from "../middleware/auth";
import { severidadStock } from "./repuestos";

const router = Router();
router.use(authenticate);

router.get("/", async (req, res, next) => {
  try {
    const sucursalId = req.user!.sucursalId;
    const ahora = new Date();
    const inicioMes = new Date(ahora.getFullYear(), ahora.getMonth(), 1);
    const finMes = new Date(ahora.getFullYear(), ahora.getMonth() + 1, 1);

    const [ordenesPorEstado, ordenesMes, ingresosMes, repuestosBajos, porTecnico, tiempos] =
      await Promise.all([
        prisma.orden.groupBy({ by: ["estado"], where: { sucursalId }, _count: { _all: true } }),
        prisma.orden.count({ where: { sucursalId, creadoAt: { gte: inicioMes, lt: finMes } } }),
        prisma.transaccion.aggregate({
          where: { sucursalId, tipo: "INGRESO", creadoAt: { gte: inicioMes, lt: finMes } },
          _sum: { monto: true },
        }),
        prisma.repuesto.findMany({
          where: { sucursalId, stock: { lte: prisma.repuesto.fields.stockMinimo } },
          orderBy: { stock: "asc" },
          take: 10,
        }),
        prisma.orden.groupBy({
          by: ["tecnicoId"],
          where: { sucursalId, tecnicoId: { not: null } },
          _count: { _all: true },
        }),
        prisma.orden.findMany({
          where: { sucursalId, entregadoEn: { not: null } },
          select: { recibidoEn: true, entregadoEn: true },
        }),
      ]);

    const tecnicoNombres = porTecnico.length
      ? await prisma.usuario.findMany({
          where: { id: { in: porTecnico.map((t) => t.tecnicoId!).filter(Boolean) } },
          select: { id: true, nombre: true },
        })
      : [];

    const tiempoPromedioHs =
      tiempos.length === 0
        ? 0
        : tiempos.reduce((s, t) => s + (t.entregadoEn!.getTime() - t.recibidoEn.getTime()), 0) /
          tiempos.length /
          3600000;

    const totalClientes = await prisma.cliente.count({ where: { sucursalId } });
    const repuestosCount = await prisma.repuesto.count({ where: { sucursalId } });
    const clientesNuevosMes = await prisma.cliente.count({
      where: { sucursalId, creadoAt: { gte: inicioMes, lt: finMes } },
    });

    const meses: { mes: string; ordenes: number; ingresos: number }[] = [];
    const MESES_NOMBRES = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
    for (let i = 5; i >= 0; i--) {
      const inicio = new Date(ahora.getFullYear(), ahora.getMonth() - i, 1);
      const fin = new Date(ahora.getFullYear(), ahora.getMonth() - i + 1, 1);
      const [count, ingresosAgg] = await Promise.all([
        prisma.orden.count({ where: { sucursalId, creadoAt: { gte: inicio, lt: fin } } }),
        prisma.transaccion.aggregate({
          where: { sucursalId, tipo: "INGRESO", creadoAt: { gte: inicio, lt: fin } },
          _sum: { monto: true },
        }),
      ]);
      meses.push({
        mes: `${MESES_NOMBRES[inicio.getMonth()]} ${String(inicio.getFullYear()).slice(-2)}`,
        ordenes: count,
        ingresos: ingresosAgg._sum.monto ?? 0,
      });
    }

    res.json({
      ordenesPorEstado,
      ordenesMes,
      ingresosMes: ingresosMes._sum.monto ?? 0,
      repuestosBajos: repuestosBajos.map((r) => ({
        id: r.id,
        nombre: r.nombre,
        stock: r.stock,
        stockMinimo: r.stockMinimo,
        faltante: r.stockMinimo - r.stock,
        severidad: severidadStock(r),
      })),
      porTecnico: porTecnico.map((t) => ({
        tecnicoId: t.tecnicoId,
        tecnico: tecnicoNombres.find((u) => u.id === t.tecnicoId)?.nombre ?? "Sin asignar",
        cantidad: t._count._all,
      })),
      tiempoPromedioHs: Math.round(tiempoPromedioHs * 10) / 10,
      totalClientes,
      repuestosCount,
      clientesNuevosMes,
      tendenciaMensual: meses,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
