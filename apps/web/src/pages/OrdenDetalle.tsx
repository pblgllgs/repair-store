import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Download, MessageCircle, QrCode } from "lucide-react";
import { api, errorMessage } from "@/lib/api";
import { BadgeEstadoOrden, BadgeEstadoPago, EmptyState, Spinner, formatFecha, formatMonto } from "@/components/ui";
import { downloadBlob } from "@/lib/download";
import { Modal } from "@/components/Modal";
import type { EstadoOrden, TipoPago } from "@repair-store/shared";

const SIGUIENTES: Record<EstadoOrden, EstadoOrden[]> = {
  RECIBIDO: ["EN_REPARACION", "ESPERANDO_REPUESTO", "CANCELADA"],
  EN_REPARACION: ["ESPERANDO_REPUESTO", "LISTO", "CANCELADA"],
  ESPERANDO_REPUESTO: ["EN_REPARACION", "CANCELADA"],
  LISTO: ["ENTREGADO"],
  ENTREGADO: [],
  CANCELADA: [],
};

const GARANTIA_LABEL: Record<string, string> = {
  ACTIVA: "Garantía activa",
  VENCIDA: "Garantía vencida",
  NO_APLICA: "Sin garantía",
  EN_PROCESO: "Garantía pendiente",
};

const GARANTIA_STYLES: Record<string, string> = {
  ACTIVA: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-200",
  VENCIDA: "bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300",
  NO_APLICA: "bg-gray-100 text-gray-500 dark:bg-gray-700 dark:text-gray-400",
  EN_PROCESO: "bg-sky-100 text-sky-700 dark:bg-sky-900 dark:text-sky-200",
};

type OrdenDetalle = {
  id: number;
  numero: number;
  estado: EstadoOrden;
  estadoPago: string;
  descripcion: string;
  diagnostico: string;
  costoManoObra: number;
  garantia: number;
  usaGarantia: boolean;
  creadoAt: string;
  entregadoEn?: string | null;
  codigoSeguimiento?: string | null;
  total: number;
  garantiaInfo: { estado: "ACTIVA" | "VENCIDA" | "NO_APLICA" | "EN_PROCESO"; vence?: string | null; diasRestantes?: number | null };
  reincidencias: {
    id: number;
    numero: number;
    descripcion: string;
    entregadoEn: string;
    garantia: number;
    usaGarantia: boolean;
    garantiaInfo: { estado: string; vence?: string | null; diasRestantes?: number | null };
  }[];
  fallas: { id: number; tipo: string; descripcion: string; creadoAt: string }[];
  pagos: { id: number; monto: number; tipoPago: string; creadoAt: string; usuario?: { nombre: string } }[];
  items: { id: number; cantidad: number; precioUnitario: number; subtotal: number; repuesto: { nombre: string } }[];
  cliente: { nombre: string; telefono: string; email?: string };
};

export default function OrdenDetalle() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const [monto, setMonto] = useState("");
  const [tipoPago, setTipoPago] = useState<TipoPago>("EFECTIVO");
  const [error, setError] = useState("");
  const [qrAbierto, setQrAbierto] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const [fallaForm, setFallaForm] = useState("");

  const registrarFalla = useMutation({
    mutationFn: () => api.post(`/ordenes/${id}/fallas`, { tipo: "DETECTADA", descripcion: fallaForm }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["orden", id] });
      setFallaForm("");
    },
    onError: (err) => setError(errorMessage(err)),
  });

  function onSubmitFalla(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (fallaForm.trim()) registrarFalla.mutate();
  }

  async function copiarCodigo() {
    if (!orden?.codigoSeguimiento) return;
    try {
      await navigator.clipboard.writeText(orden.codigoSeguimiento);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 1500);
    } catch {
      setError("No se pudo copiar el código");
    }
  }

  async function downloadFactura() {
    if (!orden) return;
    try {
      const res = await api.get(`/pdf/factura/${id}`, { responseType: "blob" });
      if (res.data) {
        downloadBlob(new Blob([res.data], { type: "application/pdf" }), `factura-${orden.numero}.pdf`);
      }
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  async function enviarWhatsApp() {
    if (!orden) return;
    try {
      const res = await api.post<{ link: string }>(`/ordenes/${id}/notificar-wa`);
      if (res.data?.link) window.open(res.data.link, "_blank");
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  const { data: orden, isLoading } = useQuery({
    queryKey: ["orden", id],
    queryFn: async () => (await api.get<OrdenDetalle>(`/ordenes/${id}`)).data,
  });

  const cambiarEstado = useMutation({
    mutationFn: (estado: EstadoOrden) => api.patch(`/ordenes/${id}/estado`, { estado }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["orden", id] });
      queryClient.invalidateQueries({ queryKey: ["ordenes"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (err) => setError(errorMessage(err)),
  });

  const registrarPago = useMutation({
    mutationFn: () => api.post("/pagos", { ordenId: Number(id), monto: Number(monto), tipoPago }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["orden", id] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      setMonto("");
    },
    onError: (err) => setError(errorMessage(err)),
  });

  function onSubmitPago(e: FormEvent) {
    e.preventDefault();
    setError("");
    registrarPago.mutate();
  }

  if (isLoading) return <Spinner />;
  if (!orden) return <EmptyState message="Orden no encontrada" />;

  const pagado = orden.pagos.reduce((s, p) => s + p.monto, 0);
  const deuda = orden.total - pagado;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link to="/ordenes" className="inline-flex items-center gap-2 text-sm text-gray-500 hover:text-gray-700">
        <ArrowLeft size={16} /> Volver a órdenes
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Orden #{orden.numero}</h1>
          <p className="text-sm text-gray-500">Recibida el {formatFecha(orden.creadoAt)}</p>
        </div>
        <div className="flex items-center gap-2">
          <button className="btn-secondary" onClick={downloadFactura}>
            <Download size={16} /> Factura PDF
          </button>
          <button
            className="btn-secondary"
            onClick={enviarWhatsApp}
            title="Enviar aviso por WhatsApp"
          >
            <MessageCircle size={16} /> WhatsApp
          </button>
          {orden.codigoSeguimiento && (
            <button className="btn-secondary" onClick={() => setQrAbierto(true)} title="Código QR de seguimiento">
              <QrCode size={16} /> QR
            </button>
          )}
          <BadgeEstadoOrden estado={orden.estado} />
          <BadgeEstadoPago estado={orden.estadoPago as never} />
        </div>
      </div>

      {orden.codigoSeguimiento && (
        <Modal title="Seguimiento del equipo" open={qrAbierto} onClose={() => setQrAbierto(false)}>
          <div className="flex flex-col items-center gap-4">
            <img
              src={`/api/public/track/${orden.codigoSeguimiento}/qr`}
              alt="QR de seguimiento"
              className="h-56 w-56 rounded-lg border border-gray-100"
            />
            <div className="text-center">
              <p className="text-sm text-gray-500">Código de seguimiento</p>
              <p className="font-mono text-lg font-bold tracking-widest">{orden.codigoSeguimiento}</p>
              <button
                type="button"
                className="btn-secondary mt-2 px-3 py-1 text-xs"
                onClick={copiarCodigo}
              >
                {copiado ? "¡Copiado!" : "Copiar código"}
              </button>
            </div>
            <div className="rounded-lg bg-gray-50 p-3 text-center text-xs text-gray-500">
              <p>El cliente puede escanear el QR o ingresar el código</p>
              <p>en <span className="font-mono">/track/{orden.codigoSeguimiento}</span> para ver el estado.</p>
            </div>
          </div>
        </Modal>
      )}

      <div className="card space-y-2">
        <h3 className="font-semibold">Cliente</h3>
        <p className="font-medium">{orden.cliente.nombre}</p>
        <p className="text-sm text-gray-500">{orden.cliente.telefono}{orden.cliente.email ? ` · ${orden.cliente.email}` : ""}</p>
        <div className="border-t border-gray-100 pt-2 text-sm text-gray-600">
          <p><span className="font-medium">Equipo:</span> {orden.descripcion}</p>
          {orden.diagnostico && <p><span className="font-medium">Diagnóstico:</span> {orden.diagnostico}</p>}
          <p><span className="font-medium">Garantía:</span> {orden.garantia} días</p>
          {orden.entregadoEn && <p><span className="font-medium">Entregado:</span> {formatFecha(orden.entregadoEn)}</p>}
        </div>
      </div>

      <div className="card flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${GARANTIA_STYLES[orden.garantiaInfo.estado]}`}>
            {GARANTIA_LABEL[orden.garantiaInfo.estado]}
          </span>
          {orden.usaGarantia && <span className="rounded-full bg-sky-100 px-3 py-1 text-xs font-semibold text-sky-700 dark:bg-sky-900 dark:text-sky-200">Entra por garantía</span>}
        </div>
        {orden.garantiaInfo.estado === "ACTIVA" && orden.garantiaInfo.vence && (
          <p className="text-sm text-gray-600 dark:text-gray-300">
            Vence el {formatFecha(orden.garantiaInfo.vence)} · <span className="font-medium text-emerald-600">{orden.garantiaInfo.diasRestantes} días restantes</span>
          </p>
        )}
        {orden.garantiaInfo.estado === "VENCIDA" && (
          <p className="text-sm text-gray-500">Vencida el {orden.garantiaInfo.vence ? formatFecha(orden.garantiaInfo.vence) : ""}</p>
        )}
      </div>

      {orden.reincidencias.length > 0 && (
        <div className="card border-amber-200 bg-amber-50 dark:bg-amber-950/40">
          <h3 className="mb-2 font-semibold text-amber-800 dark:text-amber-200">Reincidencias detectadas</h3>
          <p className="mb-2 text-sm text-amber-700 dark:text-amber-300">
            Este mismo equipo ya fue reparado antes para este cliente:
          </p>
          <div className="space-y-2">
            {orden.reincidencias.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/70 px-3 py-2 text-sm dark:bg-white/5">
                <div>
                  <p className="font-medium">#{r.numero} · {r.descripcion}</p>
                  <p className="text-xs text-gray-500">Entregada el {formatFecha(r.entregadoEn)} · Garantía {r.garantia} días</p>
                </div>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${GARANTIA_STYLES[r.garantiaInfo.estado]}`}>
                  {GARANTIA_LABEL[r.garantiaInfo.estado]}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="card">
        <h3 className="mb-3 font-semibold">Repuestos</h3>
        {orden.items.length === 0 ? (
          <p className="text-sm text-gray-500">Sin repuestos.</p>
        ) : (
          <table className="table w-full">
            <thead>
              <tr><th>Repuesto</th><th>Cant.</th><th>P. unit.</th><th>Subtotal</th></tr>
            </thead>
            <tbody>
              {orden.items.map((it) => (
                <tr key={it.id} className="border-t border-gray-100">
                  <td>{it.repuesto.nombre}</td>
                  <td>{it.cantidad}</td>
                  <td>{formatMonto(it.precioUnitario)}</td>
                  <td>{formatMonto(it.subtotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <div className="mt-3 space-y-1 border-t border-gray-100 pt-3 text-sm">
          <p className="flex justify-between"><span>Mano de obra</span><span>{formatMonto(orden.costoManoObra)}</span></p>
          <p className="flex justify-between font-bold"><span>Total</span><span>{formatMonto(orden.total)}</span></p>
          <p className="flex justify-between text-emerald-600"><span>Pagado</span><span>{formatMonto(pagado)}</span></p>
          <p className="flex justify-between font-semibold text-red-600"><span>Deuda</span><span>{formatMonto(deuda)}</span></p>
        </div>
      </div>

      {SIGUIENTES[orden.estado].length > 0 && (
        <div className="card flex flex-wrap items-center gap-2">
          <h3 className="mr-2 font-semibold">Cambiar estado:</h3>
          {SIGUIENTES[orden.estado].map((estado) => (
            <button
              key={estado}
              className="btn-secondary"
              disabled={cambiarEstado.isPending}
              onClick={() => cambiarEstado.mutate(estado)}
            >
              {estado.replaceAll("_", " ")}
            </button>
          ))}
        </div>
      )}

      <div className="card">
        <h3 className="mb-3 font-semibold">Fallas del equipo</h3>
        {orden.fallas.length === 0 ? (
          <p className="text-sm text-gray-500">Sin fallas registradas.</p>
        ) : (
          <div className="space-y-2">
            {orden.fallas.map((f) => (
              <div key={f.id} className="flex items-start justify-between gap-3 rounded-lg bg-gray-50 px-3 py-2 text-sm dark:bg-gray-800">
                <div>
                  <p>{f.descripcion}</p>
                  <p className="text-xs text-gray-500">{formatFecha(f.creadoAt)}</p>
                </div>
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${f.tipo === "REPORTADA" ? "bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-200" : "bg-purple-100 text-purple-700 dark:bg-purple-900 dark:text-purple-200"}`}>
                  {f.tipo === "REPORTADA" ? "Reportada" : "Detectada"}
                </span>
              </div>
            ))}
          </div>
        )}
        <form onSubmit={onSubmitFalla} className="mt-3 flex gap-2 border-t border-gray-100 pt-3">
          <input
            className="input flex-1"
            placeholder="Nueva falla detectada durante la reparación..."
            value={fallaForm}
            onChange={(e) => setFallaForm(e.target.value)}
          />
          <button type="submit" className="btn-primary shrink-0" disabled={registrarFalla.isPending || !fallaForm.trim()}>
            {registrarFalla.isPending ? "Agregando..." : "Agregar"}
          </button>
        </form>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="card">
          <h3 className="mb-3 font-semibold">Pagos registrados</h3>
          {orden.pagos.length === 0 ? (
            <p className="text-sm text-gray-500">Sin pagos.</p>
          ) : (
            <div className="space-y-2">
              {orden.pagos.map((p) => (
                <div key={p.id} className="flex items-center justify-between rounded-lg bg-gray-50 px-3 py-2 text-sm">
                  <span className="text-gray-500">{formatFecha(p.creadoAt)} · {p.tipoPago}{p.usuario ? ` · ${p.usuario.nombre}` : ""}</span>
                  <span className="font-semibold">{formatMonto(p.monto)}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <h3 className="mb-3 font-semibold">Registrar pago</h3>
          {deuda <= 0 ? (
            <p className="text-sm font-medium text-emerald-600">Orden saldada ✓</p>
          ) : (
            <form onSubmit={onSubmitPago} className="space-y-3">
              <div>
                <label className="label">Monto (deuda: {formatMonto(deuda)})</label>
                <input type="number" min={0.01} max={deuda} step="0.01" className="input" value={monto} onChange={(e) => setMonto(e.target.value)} required />
              </div>
              <div>
                <label className="label">Tipo de pago</label>
                <select className="input" value={tipoPago} onChange={(e) => setTipoPago(e.target.value as TipoPago)}>
                  <option value="EFECTIVO">Efectivo</option>
                  <option value="TARJETA">Tarjeta</option>
                  <option value="TRANSFERENCIA">Transferencia</option>
                </select>
              </div>
              {error && <p className="text-sm text-red-600">{error}</p>}
              <button type="submit" className="btn-primary w-full" disabled={registrarPago.isPending || !monto}>
                {registrarPago.isPending ? "Registrando..." : "Registrar pago"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
