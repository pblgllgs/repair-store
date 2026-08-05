import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Search, Download, History } from "lucide-react";
import { api, errorMessage } from "@/lib/api";
import { Modal } from "@/components/Modal";
import { BadgeEstadoOrden, EmptyState, Spinner, formatFecha, formatMonto } from "@/components/ui";
import { downloadBlob } from "@/lib/download";

type Cliente = {
  id: number;
  nombre: string;
  telefono: string;
  email: string;
  direccion: string;
  creadoAt: string;
  _count?: { ordenes: number };
};

type HistorialOrden = {
  id: number;
  numero: number;
  estado: string;
  descripcion: string;
  creadoAt: string;
  total: number;
  pagado: number;
  tecnico?: { nombre: string } | null;
  fallas: { id: number; tipo: string; descripcion: string }[];
  garantia: { estado: string };
};

type Historial = {
  cliente: { nombre: string; telefono: string; creadoAt: string };
  totalOrdenes: number;
  totalGastado: number;
  repuestosConsumidos: number;
  ordenesActivas: number;
  garantiasActivas: number;
  reincidenciasGarantia: number;
  ordenes: HistorialOrden[];
};

const GARANTIA_LABEL: Record<string, string> = {
  ACTIVA: "En garantía",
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

const vacio = { nombre: "", telefono: "", email: "", direccion: "" };

export default function Clientes() {
  const queryClient = useQueryClient();
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState(vacio);
  const [error, setError] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [historialId, setHistorialId] = useState<number | null>(null);

  const { data: clientes, isLoading } = useQuery({
    queryKey: ["clientes"],
    queryFn: async () => (await api.get<Cliente[]>("/clientes")).data,
  });

  const { data: historial, isLoading: historialLoading } = useQuery({
    queryKey: ["cliente-historial", historialId],
    queryFn: async () => (await api.get<Historial>(`/clientes/${historialId}/historial`)).data,
    enabled: historialId !== null,
  });

  const crear = useMutation({
    mutationFn: (payload: typeof vacio) => api.post("/clientes", payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["clientes"] });
      setModal(false);
      setForm(vacio);
    },
    onError: (err) => setError(errorMessage(err)),
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    crear.mutate(form);
  }

  async function exportCSV() {
    try {
      const res = await api.get("/export/clientes", { responseType: "blob" });
      if (res.data) {
        downloadBlob(res.data, `clientes-${new Date().toISOString().slice(0, 7)}.csv`);
      }
    } catch (err) {
      console.error(err);
    }
  }

  const filtrados = (clientes ?? []).filter(
    (c) => c.nombre.toLowerCase().includes(busqueda.toLowerCase()) || c.telefono.includes(busqueda)
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Clientes</h1>
        <div className="flex gap-2">
          <button className="btn-secondary" onClick={exportCSV}>
            <Download size={16} /> Exportar CSV
          </button>
          <button className="btn-primary" onClick={() => setModal(true)}>
            <Plus size={16} /> Nuevo cliente
          </button>
        </div>
      </div>

      <div className="relative max-w-sm">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <input
          className="input pl-9"
          placeholder="Buscar por nombre o teléfono..."
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
        />
      </div>

      {isLoading ? (
        <Spinner />
      ) : !filtrados.length ? (
        <EmptyState message="No hay clientes" />
      ) : (
        <div className="card overflow-x-auto">
          <table className="table w-full">
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Teléfono</th>
                <th>Email</th>
                <th>Órdenes</th>
                <th>Desde</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {filtrados.map((c) => (
                <tr key={c.id} className="border-t border-gray-100">
                  <td className="font-medium">{c.nombre}</td>
                  <td>{c.telefono}</td>
                  <td>{c.email || "—"}</td>
                  <td>{c._count?.ordenes ?? 0}</td>
                  <td>{formatFecha(c.creadoAt)}</td>
                  <td>
                    <button
                      className="btn-secondary px-2 py-1 text-xs"
                      onClick={() => setHistorialId(c.id)}
                      title="Ver historial completo"
                    >
                      <History size={14} /> Historial
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal title="Nuevo cliente" open={modal} onClose={() => setModal(false)}>
        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label className="label">Nombre *</label>
            <input className="input" value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} required />
          </div>
          <div>
            <label className="label">Teléfono *</label>
            <input className="input" value={form.telefono} onChange={(e) => setForm({ ...form, telefono: e.target.value })} required />
          </div>
          <div>
            <label className="label">Email</label>
            <input type="email" className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <div>
            <label className="label">Dirección</label>
            <input className="input" value={form.direccion} onChange={(e) => setForm({ ...form, direccion: e.target.value })} />
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setModal(false)}>Cancelar</button>
            <button type="submit" className="btn-primary" disabled={crear.isPending}>
              {crear.isPending ? "Guardando..." : "Guardar"}
            </button>
          </div>
        </form>
      </Modal>

      <Modal title="Historial del cliente" open={historialId !== null} onClose={() => setHistorialId(null)}>
        {historialLoading ? (
          <Spinner />
        ) : historial ? (
          <div className="space-y-4">
            <div>
              <h3 className="font-semibold">{historial.cliente.nombre}</h3>
              <p className="text-sm text-gray-500">Tel: {historial.cliente.telefono} · Cliente desde {formatFecha(historial.cliente.creadoAt)}</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg bg-gray-50 p-3 text-center">
                <p className="text-lg font-bold">{historial.totalOrdenes}</p>
                <p className="text-xs text-gray-500">Órdenes totales</p>
              </div>
              <div className="rounded-lg bg-gray-50 p-3 text-center">
                <p className="text-lg font-bold text-emerald-600">{formatMonto(historial.totalGastado)}</p>
                <p className="text-xs text-gray-500">Gasto acumulado</p>
              </div>
              <div className="rounded-lg bg-gray-50 p-3 text-center">
                <p className="text-lg font-bold">{historial.repuestosConsumidos}</p>
                <p className="text-xs text-gray-500">Repuestos usados</p>
              </div>
              <div className="rounded-lg bg-gray-50 p-3 text-center">
                <p className="text-lg font-bold text-amber-600">{historial.ordenesActivas}</p>
                <p className="text-xs text-gray-500">En proceso</p>
              </div>
              <div className="rounded-lg bg-gray-50 p-3 text-center">
                <p className="text-lg font-bold text-emerald-600">{historial.garantiasActivas}</p>
                <p className="text-xs text-gray-500">Garantías activas</p>
              </div>
              <div className="rounded-lg bg-gray-50 p-3 text-center">
                <p className="text-lg font-bold text-sky-600">{historial.reincidenciasGarantia}</p>
                <p className="text-xs text-gray-500">Por garantía</p>
              </div>
            </div>
            <div className="space-y-2">
              <p className="text-sm font-semibold">Historial de órdenes</p>
              {historial.ordenes.length === 0 ? (
                <EmptyState message="Sin órdenes registradas" />
              ) : (
                historial.ordenes.map((o) => (
                  <div key={o.id} className="flex items-center justify-between gap-3 rounded-lg border border-gray-100 px-3 py-2 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-medium">#{o.numero} · {o.descripcion}</p>
                      <p className="text-xs text-gray-500">
                        {formatFecha(o.creadoAt)}{o.tecnico ? ` · ${o.tecnico.nombre}` : ""}
                        {o.fallas.length > 0 && ` · ${o.fallas.length} falla${o.fallas.length > 1 ? "s" : ""}`}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className={`hidden rounded-full px-2 py-0.5 text-xs font-semibold sm:inline-block ${GARANTIA_STYLES[o.garantia.estado] ?? GARANTIA_STYLES.NO_APLICA}`}>
                        {GARANTIA_LABEL[o.garantia.estado] ?? "Sin garantía"}
                      </span>
                      <BadgeEstadoOrden estado={o.estado as never} />
                      <span className="font-semibold">{formatMonto(o.total)}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        ) : (
          <EmptyState message="No se pudo cargar el historial" />
        )}
      </Modal>
    </div>
  );
}
