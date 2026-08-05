import type { EstadoOrden } from "@repair-store/shared";
import { config } from "../config";

const MENSAJES: Record<EstadoOrden, string> = {
  RECIBIDO: "Tu equipo fue recibido. Pronto comenzaremos la reparación.",
  EN_REPARACION: "Tu equipo está en reparación.",
  ESPERANDO_REPUESTO: "Estamos esperando un repuesto para tu equipo.",
  LISTO: "Tu equipo está listo para retirar. ¡Te esperamos!",
  ENTREGADO: "Tu equipo fue entregado. Gracias por confiar en nosotros.",
  CANCELADA: "Tu orden fue cancelada. Contactanos para más información.",
};

export function waLink(telefono: string, texto: string): string {
  const numero = telefono.replace(/\D/g, "");
  return `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;
}

export function mensajeStockBajo(
  repuestos: { nombre: string; stock: number; stockMinimo: number; faltante: number }[]
): string {
  const lineas = repuestos
    .map((r) => `• ${r.nombre}: ${r.stock} (mín. ${r.stockMinimo} — faltan ${r.faltante})`)
    .join("\n");
  return `Repair Store: Alerta de stock bajo\n${lineas}`;
}

export function mensajeOrden(orden: {
  numero: number;
  estado: EstadoOrden;
  descripcion: string;
  codigoSeguimiento: string | null;
}): string {
  const estado = MENSAJES[orden.estado] ?? "Hay novedades en tu orden.";
  let mensaje = `Repair Store: ${estado}\nOrden N° ${orden.numero} — ${orden.descripcion}`;
  if (orden.codigoSeguimiento) {
    mensaje += `\nSeguí tu equipo: ${config.publicUrl}/track/${orden.codigoSeguimiento}`;
  }
  return mensaje;
}
