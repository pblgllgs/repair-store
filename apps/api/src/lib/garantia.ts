import type { EstadoOrden } from "@repair-store/shared";

export type GarantiaInfo = {
  estado: "ACTIVA" | "VENCIDA" | "NO_APLICA" | "EN_PROCESO";
  vence: Date | null;
  diasRestantes: number | null;
};

export function infoGarantia(orden: {
  garantia: number;
  estado: EstadoOrden;
  entregadoEn: Date | null;
}): GarantiaInfo {
  if (orden.garantia <= 0) return { estado: "NO_APLICA", vence: null, diasRestantes: null };
  if (orden.estado !== "ENTREGADO" || !orden.entregadoEn) {
    return { estado: "EN_PROCESO", vence: null, diasRestantes: null };
  }
  const vence = new Date(orden.entregadoEn.getTime() + orden.garantia * 86400000);
  const diasRestantes = Math.floor((vence.getTime() - Date.now()) / 86400000);
  return { estado: diasRestantes >= 0 ? "ACTIVA" : "VENCIDA", vence, diasRestantes };
}
