import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Wrench, Search } from "lucide-react";
import { api, errorMessage } from "@/lib/api";
import { BadgeEstadoOrden, EmptyState, Spinner, formatFecha, formatMonto } from "@/components/ui";
import type { EstadoOrden } from "@repair-store/shared";

type TrackData = {
  numero: number;
  estado: EstadoOrden;
  estadoPago: string;
  descripcion: string;
  diagnostico: string;
  costoManoObra: number;
  garantia: number;
  recibidoEn: string;
  entregadoEn?: string | null;
  cliente: { nombre: string };
  tecnico: { nombre: string } | null;
  items: { cantidad: number; precioUnitario: number; subtotal: number; repuesto: { nombre: string } }[];
  fallas: { id: number; tipo: string; descripcion: string; creadoAt: string }[];
  total: number;
  pagado: number;
  garantiaInfo: { estado: "ACTIVA" | "VENCIDA" | "NO_APLICA" | "EN_PROCESO"; vence?: string | null; diasRestantes?: number | null };
};

const GARANTIA_LABEL: Record<string, string> = {
  ACTIVA: "Garantía activa",
  VENCIDA: "Garantía vencida",
  NO_APLICA: "Sin garantía",
  EN_PROCESO: "Garantía pendiente",
};

const GARANTIA_STYLES: Record<string, string> = {
  ACTIVA: "bg-emerald-100 text-emerald-700",
  VENCIDA: "bg-gray-200 text-gray-600",
  NO_APLICA: "bg-gray-100 text-gray-500",
  EN_PROCESO: "bg-sky-100 text-sky-700",
};

export default function Track() {
  const { codigo } = useParams();
  const navigate = useNavigate();
  const [busqueda, setBusqueda] = useState("");
  const codigoLimpio = (codigo ?? "").trim().toUpperCase();

  const { data: orden, isLoading, error } = useQuery({
    queryKey: ["track", codigoLimpio],
    queryFn: async () => (await api.get<TrackData>(`/public/track/${codigoLimpio}`)).data,
    enabled: codigoLimpio.length > 0,
    retry: false,
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const code = busqueda.trim().toUpperCase();
    if (code) navigate(`/track/${code}`);
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 p-4">
      <div className="w-full max-w-xl">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-xl bg-brand-600 text-white">
            <Wrench size={24} />
          </div>
          <h1 className="text-xl font-bold">Seguimiento de reparación</h1>
          <p className="text-sm text-gray-500">Repair Store · Ingresá tu código para ver el estado</p>
        </div>

        <form onSubmit={onSubmit} className="card mb-6 flex gap-2">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              className="input pl-9 font-mono uppercase"
              placeholder="Ej: 8852E2615821"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
            />
          </div>
          <button type="submit" className="btn-primary">Buscar</button>
        </form>

        {codigoLimpio ? (
          <>
        {isLoading ? (
          <div className="card">
            <Spinner />
          </div>
        ) : error ? (
          <div className="card text-center">
            <EmptyState message={errorMessage(error)} />
            <Link to="/login" className="mt-2 inline-block text-sm font-medium text-brand-600 hover:underline">
              Volver al inicio
            </Link>
          </div>
        ) : orden ? (
          <div className="card space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">Orden N° {orden.numero}</p>
                <p className="font-medium">{orden.cliente.nombre}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${GARANTIA_STYLES[orden.garantiaInfo.estado]}`}>
                  {GARANTIA_LABEL[orden.garantiaInfo.estado]}
                </span>
                <BadgeEstadoOrden estado={orden.estado} />
              </div>
            </div>

            <div className="space-y-1 text-sm">
              <p><span className="font-medium">Equipo:</span> {orden.descripcion}</p>
              {orden.diagnostico && <p><span className="font-medium">Diagnóstico:</span> {orden.diagnostico}</p>}
              <p><span className="font-medium">Recibida:</span> {formatFecha(orden.recibidoEn)}</p>
              {orden.tecnico && <p><span className="font-medium">Técnico:</span> {orden.tecnico.nombre}</p>}
              {orden.entregadoEn && <p><span className="font-medium">Entregada:</span> {formatFecha(orden.entregadoEn)}</p>}
              {orden.garantiaInfo.estado === "ACTIVA" && orden.garantiaInfo.vence && (
                <p className="text-emerald-600">
                  <span className="font-medium">Garantía activa</span> hasta el {formatFecha(orden.garantiaInfo.vence)}
                </p>
              )}
            </div>

            {orden.fallas.length > 0 && (
              <div className="rounded-lg bg-gray-50 p-3 text-sm">
                <p className="mb-2 font-semibold">Fallas registradas</p>
                {orden.fallas.map((f) => (
                  <p key={f.id} className="flex justify-between gap-3">
                    <span>{f.descripcion}</span>
                    <span className="shrink-0 text-xs text-gray-500">{f.tipo === "REPORTADA" ? "Reportada" : "Detectada"}</span>
                  </p>
                ))}
              </div>
            )}

            {orden.items.length > 0 && (
              <div className="rounded-lg bg-gray-50 p-3 text-sm">
                <p className="mb-2 font-semibold">Repuestos</p>
                {orden.items.map((it, i) => (
                  <p key={i} className="flex justify-between">
                    <span>{it.repuesto.nombre} × {it.cantidad}</span>
                    <span>{formatMonto(it.subtotal)}</span>
                  </p>
                ))}
              </div>
            )}

            <div className="space-y-1 border-t border-gray-100 pt-3 text-sm">
              <p className="flex justify-between"><span>Mano de obra</span><span>{formatMonto(orden.costoManoObra)}</span></p>
              <p className="flex justify-between font-bold"><span>Total</span><span>{formatMonto(orden.total)}</span></p>
              <p className="flex justify-between text-emerald-600"><span>Pagado</span><span>{formatMonto(orden.pagado)}</span></p>
              {orden.total - orden.pagado > 0 && (
                <p className="flex justify-between font-semibold text-red-600">
                  <span>Pendiente</span><span>{formatMonto(orden.total - orden.pagado)}</span>
                </p>
              )}
            </div>

            <p className="border-t border-gray-100 pt-3 text-center text-xs text-gray-400">
              Garantía de {orden.garantia} días. Ante dudas, contactá con tu sucursal Repair Store.
            </p>
          </div>
        ) : null}
          </>
        ) : (
          <div className="card text-center">
            <EmptyState message="Ingresá un código de seguimiento para consultar tu reparación." />
            <Link to="/login" className="mt-2 inline-block text-sm font-medium text-brand-600 hover:underline">
              Volver al inicio
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
