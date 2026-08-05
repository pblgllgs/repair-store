import { prisma } from "./prisma";
import { PassThrough } from "stream";

const PDFDocument: any = require("pdfkit");

function formatMonto(n: number): string {
  return new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).format(n);
}

function docToBuffer(doc: any): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", (err: Error) => reject(err));
  });
}

export async function generarFactura(orden: any): Promise<Buffer> {
  const doc = new PDFDocument({ margin: 50, size: "A4" });

  const total = orden.items.reduce((s: number, i: any) => s + i.subtotal, 0) + orden.costoManoObra;
  const pagado = orden.pagos.reduce((s: number, p: any) => s + p.monto, 0);
  const deuda = total - pagado;

  doc.fontSize(28).font("Helvetica-Bold").text("Repair Store", { align: "center" });
  doc.fontSize(10).font("Helvetica").text("Sistema de Gestión de Reparaciones", { align: "center" });
  doc.moveDown(0.5);
  doc.lineWidth(1).lineCap("round").moveTo(50, doc.y).lineTo(550, doc.y).stroke();
  doc.moveDown(0.5);

  doc.fontSize(18).font("Helvetica-Bold").text("FACTURA", { align: "center" });
  doc.moveDown(0.3);

  const infoX = 50;
  const infoY = doc.y;
  doc.fontSize(10).font("Helvetica");
  doc.text(`N° Factura: #${orden.numero}`, infoX, infoY);
  doc.text(`Fecha: ${new Date(orden.creadoAt).toLocaleDateString("es-AR")}`, infoX + 200, infoY);
  doc.text(`Orden N°: #${orden.numero}`, infoX, infoY + 18);
  doc.text(`Estado: ${orden.estado.replaceAll("_", " ")}`, infoX + 200, infoY + 18);
  doc.moveDown(0.5);

  doc.fontSize(11).font("Helvetica-Bold").text("Datos del cliente");
  doc.fontSize(10).font("Helvetica");
  doc.text(orden.cliente.nombre);
  doc.text(`Tel: ${orden.cliente.telefono}`);
  if (orden.cliente.email) doc.text(orden.cliente.email);
  doc.moveDown(0.3);

  doc.fontSize(11).font("Helvetica-Bold").text("Equipo");
  doc.fontSize(10).font("Helvetica");
  doc.text(orden.descripcion);
  if (orden.diagnostico) doc.text(`Diagnóstico: ${orden.diagnostico}`);
  doc.text(`Garantía: ${orden.garantia} días`);
  doc.moveDown(0.3);

  doc.fontSize(11).font("Helvetica-Bold").text("Detalle de repuestos");
  doc.moveDown(0.2);

  const colX = [50, 250, 350, 430, 510];
  const headers = ["Repuesto", "Cant.", "P. Unit.", "Subtotal"];
  doc.fontSize(9).font("Helvetica-Bold");
  headers.forEach((h: string, i: number) => doc.text(h, colX[i]));
  doc.moveDown(0.2);
  doc.lineWidth(0.5).moveTo(50, doc.y).lineTo(550, doc.y).stroke();
  doc.moveDown(0.1);

  doc.fontSize(9).font("Helvetica");
  orden.items.forEach((item: any) => {
    doc.text(item.repuesto.nombre, colX[0], doc.y, { width: 190 });
    doc.text(String(item.cantidad), colX[1], doc.y);
    doc.text(formatMonto(item.precioUnitario), colX[2], doc.y);
    doc.text(formatMonto(item.subtotal), colX[3], doc.y);
    doc.moveDown(0.25);
  });

  doc.lineWidth(0.5).moveTo(50, doc.y).lineTo(550, doc.y).stroke();
  doc.moveDown(0.2);

  doc.fontSize(10).font("Helvetica");
  doc.text("Mano de obra:", 400, doc.y);
  doc.text(formatMonto(orden.costoManoObra), 510, doc.y, { align: "right" });
  doc.moveDown(0.2);
  doc.fontSize(12).font("Helvetica-Bold").text("TOTAL:", 400, doc.y);
  doc.text(formatMonto(total), 510, doc.y, { align: "right" });
  doc.moveDown(0.3);

  doc.fontSize(11).font("Helvetica-Bold").text("Pagos");
  doc.fontSize(10).font("Helvetica");
  if (orden.pagos.length === 0) {
    doc.text("Sin pagos registrados");
  } else {
    orden.pagos.forEach((p: any) => {
      doc.text(`${formatMonto(p.monto)} — ${p.tipoPago}`);
    });
  }
  doc.moveDown(0.2);
  doc.fontSize(11).font("Helvetica-Bold").text(`Pagado: ${formatMonto(pagado)}`);
  if (deuda > 0) {
    doc.font("Helvetica").text(`Deuda: ${formatMonto(deuda)}`, { color: "red" });
  } else {
    doc.font("Helvetica").text("Saldo: Saldo cancelado ✓", { color: "green" });
  }

  doc.moveDown(1);
  doc.fontSize(8).font("Helvetica").text("Gracias por confiar en Repair Store.", { align: "center" });

  doc.end();
  return docToBuffer(doc);
}

export async function generarReporte(sucursalId: number): Promise<Buffer> {
  const ahora = new Date();
  const inicioMes = new Date(ahora.getFullYear(), ahora.getMonth(), 1);
  const finMes = new Date(ahora.getFullYear(), ahora.getMonth() + 1, 1);

  const [ordenes, transacciones, repuestosBajos, tecnicos] = await Promise.all([
    prisma.orden.findMany({
      where: { sucursalId, creadoAt: { gte: inicioMes, lt: finMes } },
      include: { cliente: { select: { nombre: true } }, items: true, pagos: true },
    }),
    prisma.transaccion.findMany({
      where: { sucursalId, tipo: "INGRESO", creadoAt: { gte: inicioMes, lt: finMes } },
    }),
    prisma.repuesto.findMany({
      where: { sucursalId, stock: { lte: prisma.repuesto.fields.stockMinimo } },
    }),
    prisma.orden.groupBy({
      by: ["tecnicoId"],
      where: { sucursalId, tecnicoId: { not: null }, creadoAt: { gte: inicioMes, lt: finMes } },
      _count: { _all: true },
    }),
  ]);

  const totalIngresos = transacciones.reduce((s: number, t: any) => s + t.monto, 0);
  const totalOrdenes = ordenes.length;
  const totalPagado = ordenes.reduce(
    (s: number, o: any) => s + o.pagos.reduce((ps: number, p: any) => ps + p.monto, 0),
    0
  );

  const doc = new PDFDocument({ margin: 50, size: "A4" });

  doc.fontSize(24).font("Helvetica-Bold").text("Reporte de Gestión", { align: "center" });
  doc.fontSize(10).font("Helvetica").text(
    `Período: ${inicioMes.toLocaleDateString("es-AR")} — ${finMes.toLocaleDateString("es-AR")}`,
    { align: "center" }
  );
  doc.moveDown(0.5);
  doc.lineWidth(1).moveTo(50, doc.y).lineTo(550, doc.y).stroke();
  doc.moveDown(0.5);

  doc.fontSize(14).font("Helvetica-Bold").text("Resumen del mes");
  doc.moveDown(0.2);
  const summary = [
    { label: "Órdenes del mes", value: String(totalOrdenes) },
    { label: "Ingresos del mes", value: formatMonto(totalIngresos) },
    { label: "Pagos cobrados", value: formatMonto(totalPagado) },
    { label: "Repuestos con stock bajo", value: String(repuestosBajos.length) },
  ];
  summary.forEach(({ label, value }: any) => {
    doc.fontSize(10).font("Helvetica").text(`${label}:`, { continued: true, width: 250 });
    doc.font("Helvetica-Bold").text(value);
  });
  doc.moveDown(0.4);

  const estados = ["RECIBIDO", "EN_REPARACION", "ESPERANDO_REPUESTO", "LISTO", "ENTREGADO", "CANCELADA"] as const;
  const porEstado = estados
    .map((e: string) => ({ estado: e, cantidad: ordenes.filter((o: any) => o.estado === e).length }))
    .filter((e: any) => e.cantidad > 0);

  doc.fontSize(12).font("Helvetica-Bold").text("Órdenes por estado");
  porEstado.forEach(({ estado, cantidad }: any) => {
    doc.fontSize(10).font("Helvetica").text(`${estado.replaceAll("_", " ")}: ${cantidad}`);
  });
  doc.moveDown(0.3);

  if (repuestosBajos.length > 0) {
    doc.fontSize(12).font("Helvetica-Bold").text("⚠ Repuestos con stock bajo");
    repuestosBajos.forEach((r: any) => {
      doc.fontSize(10).font("Helvetica").text(`${r.nombre} — Stock: ${r.stock} (mín: ${r.stockMinimo})`);
    });
    doc.moveDown(0.3);
  }

  if (tecnicos.length > 0) {
    const tecnicoNombres = await prisma.usuario.findMany({
      where: { id: { in: tecnicos.map((t: any) => t.tecnicoId).filter(Boolean) } },
      select: { id: true, nombre: true },
    });
    doc.fontSize(12).font("Helvetica-Bold").text("Rendimiento por técnico");
    tecnicos.forEach((t: any) => {
      const nombre = tecnicoNombres.find((u: any) => u.id === t.tecnicoId)?.nombre ?? "Sin asignar";
      doc.fontSize(10).font("Helvetica").text(`${nombre}: ${t._count._all} órdenes`);
    });
  }

  doc.moveDown(0.5);
  doc.fontSize(8).font("Helvetica").text("Reporte generado automáticamente por Repair Store.", { align: "center" });

  doc.end();
  return docToBuffer(doc);
}
