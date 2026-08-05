import { Router } from "express";
import QRCode from "qrcode";
import { prisma } from "../lib/prisma";
import { config } from "../config";
import { infoGarantia } from "../lib/garantia";

const router = Router();

function totalOrden(orden: { costoManoObra: number; items: { subtotal: number }[] }): number {
  const items = orden.items.reduce((sum, i) => sum + i.subtotal, 0);
  return items + orden.costoManoObra;
}

router.get("/track/:codigo", async (req, res, next) => {
  try {
    const codigo = String(req.params.codigo).trim().toUpperCase();
    const orden = await prisma.orden.findUnique({
      where: { codigoSeguimiento: codigo },
      include: {
        cliente: { select: { nombre: true } },
        tecnico: { select: { nombre: true } },
        items: { include: { repuesto: { select: { nombre: true } } } },
        pagos: true,
        fallas: { orderBy: { creadoAt: "desc" } },
      },
    });
    if (!orden) return res.status(404).json({ error: "Código de seguimiento no válido" });

    res.json({
      id: orden.id,
      numero: orden.numero,
      estado: orden.estado,
      estadoPago: orden.estadoPago,
      descripcion: orden.descripcion,
      diagnostico: orden.diagnostico,
      costoManoObra: orden.costoManoObra,
      garantia: orden.garantia,
      recibidoEn: orden.recibidoEn,
      entregadoEn: orden.entregadoEn,
      usaGarantia: orden.usaGarantia,
      cliente: orden.cliente,
      tecnico: orden.tecnico,
      items: orden.items,
      fallas: orden.fallas,
      total: totalOrden(orden),
      pagado: orden.pagos.reduce((sum, p) => sum + p.monto, 0),
      garantiaInfo: infoGarantia(orden),
    });
  } catch (err) {
    next(err);
  }
});

router.get("/track/:codigo/qr", async (req, res, next) => {
  try {
    const codigo = String(req.params.codigo).trim().toUpperCase();
    const orden = await prisma.orden.findUnique({
      where: { codigoSeguimiento: codigo },
      select: { id: true, numero: true },
    });
    if (!orden) return res.status(404).json({ error: "Código de seguimiento no válido" });

    const url = `${config.publicUrl}/track/${codigo}`;
    const png = await QRCode.toBuffer(url, { type: "png", width: 320, margin: 2 });
    res.set("Content-Type", "image/png");
    res.set("Content-Disposition", `inline; filename="qr-orden-${orden.numero}.png"`);
    res.send(png);
  } catch (err) {
    next(err);
  }
});

export default router;
