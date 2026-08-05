import type { EstadoOrden, EstadoPago } from "@repair-store/shared";

const ESTADO_ORDEN_STYLES: Record<EstadoOrden, string> = {
  RECIBIDO: "bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-200",
  EN_REPARACION: "bg-amber-100 text-amber-700 dark:bg-amber-900 dark:text-amber-200",
  ESPERANDO_REPUESTO: "bg-purple-100 text-purple-700 dark:bg-purple-900 dark:text-purple-200",
  LISTO: "bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-200",
  ENTREGADO: "bg-gray-200 text-gray-700 dark:bg-gray-700 dark:text-gray-200",
  CANCELADA: "bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-200",
};

const ESTADO_ORDEN_LABEL: Record<EstadoOrden, string> = {
  RECIBIDO: "Recibido",
  EN_REPARACION: "En reparación",
  ESPERANDO_REPUESTO: "Esperando repuesto",
  LISTO: "Listo",
  ENTREGADO: "Entregado",
  CANCELADA: "Cancelada",
};

const ESTADO_PAGO_STYLES: Record<EstadoPago, string> = {
  PENDIENTE: "bg-orange-100 text-orange-700 dark:bg-orange-900 dark:text-orange-200",
  PARCIAL: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900 dark:text-yellow-200",
  PAGADO: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-200",
};

export function BadgeEstadoOrden({ estado }: { estado: EstadoOrden }) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${ESTADO_ORDEN_STYLES[estado]}`}>
      {ESTADO_ORDEN_LABEL[estado]}
    </span>
  );
}

export function BadgeEstadoPago({ estado }: { estado: EstadoPago }) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${ESTADO_PAGO_STYLES[estado]}`}>
      {estado}
    </span>
  );
}

export function Spinner() {
  return (
    <div className="flex justify-center py-10">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-gray-300 border-t-brand-600 dark:border-gray-600 dark:border-t-brand-400" />
    </div>
  );
}

export function EmptyState({ message }: { message: string }) {
  return <div className="py-10 text-center text-sm text-gray-500 dark:text-gray-400">{message}</div>;
}

export function formatMonto(n: number) {
  return new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).format(n);
}

export function formatFecha(d: string) {
  return new Date(d).toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit", year: "numeric" });
}
