import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ClipboardList, Users, Package, Clock, TrendingUp, AlertTriangle, Download, MessageCircle } from "lucide-react";
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { api } from "@/lib/api";
import { EmptyState, Spinner, formatMonto } from "@/components/ui";
import { downloadBlob } from "@/lib/download";
import type { EstadoOrden } from "@repair-store/shared";

type DashboardData = {
  ordenesPorEstado: { estado: EstadoOrden; _count: { _all: number } }[];
  ordenesMes: number;
  ingresosMes: number;
  repuestosBajos: { id: number; nombre: string; stock: number; stockMinimo: number; faltante: number; severidad: "CRITICO" | "BAJO" }[];
  porTecnico: { tecnico: string; cantidad: number }[];
  tiempoPromedioHs: number;
  totalClientes: number;
  repuestosCount: number;
  clientesNuevosMes: number;
  tendenciaMensual: { mes: string; ordenes: number; ingresos: number }[];
};

const ESTADO_COLOR: Record<EstadoOrden, string> = {
  RECIBIDO: "#3b82f6",
  EN_REPARACION: "#f59e0b",
  ESPERANDO_REPUESTO: "#a855f7",
  LISTO: "#22c55e",
  ENTREGADO: "#6b7280",
  CANCELADA: "#ef4444",
};

const ESTADO_LABEL: Record<EstadoOrden, string> = {
  RECIBIDO: "Recibido",
  EN_REPARACION: "En rep.",
  ESPERANDO_REPUESTO: "Esperando",
  LISTO: "Listo",
  ENTREGADO: "Entregado",
  CANCELADA: "Cancelada",
};

export default function Dashboard() {
  const { data, isLoading } = useQuery({
    queryKey: ["dashboard"],
    queryFn: async () => (await api.get<DashboardData>("/dashboard")).data,
    enabled: !!localStorage.getItem("token"),
  });

  async function downloadReport() {
    try {
      const res = await api.get("/pdf/reporte", { responseType: "blob" });
      if (res.data) downloadBlob(res.data, `reporte.pdf`);
    } catch (err) {
      console.error(err);
    }
  }

  async function exportCSV() {
    try {
      const res = await api.get("/export/ordenes", { responseType: "blob" });
      if (res.data) downloadBlob(res.data, `ordenes-${new Date().toISOString().slice(0, 7)}.csv`);
    } catch (err) {
      console.error(err);
    }
  }

  async function notificarStock() {
    try {
      const res = await api.post("/repuestos/notificar-stock");
      const link = res.data?.link;
      if (link) window.open(link, "_blank", "noopener,noreferrer");
    } catch (err) {
      console.error(err);
    }
  }

  if (isLoading) return <Spinner />;
  if (!data) return <EmptyState message="Sin datos" />;

  const totalEstado = data.ordenesPorEstado.reduce((s, e) => s + e._count._all, 0);
  const stats = [
    { label: "Órdenes del mes", value: String(data.ordenesMes), icon: ClipboardList },
    { label: "Ingresos del mes", value: formatMonto(data.ingresosMes), icon: TrendingUp },
    { label: "Clientes", value: String(data.totalClientes), icon: Users },
    { label: "Repuestos", value: String(data.repuestosCount), icon: Package },
  ];
  const estadoChartData = data.ordenesPorEstado.map((e) => ({
    name: ESTADO_LABEL[e.estado as EstadoOrden] ?? e.estado,
    cantidad: e._count._all,
    color: ESTADO_COLOR[e.estado as EstadoOrden] ?? "#6366f1",
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold dark:text-gray-100">Dashboard</h1>
        <div className="flex gap-2">
          <button className="btn-secondary" onClick={exportCSV}>
            <Download size={16} /> CSV Órdenes
          </button>
          <button className="btn-secondary" onClick={downloadReport}>
            <Download size={16} /> Reporte PDF
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(({ label, value, icon: Icon }) => (
          <div key={label} className="card flex items-center gap-4">
            <div className="rounded-lg bg-brand-50 p-3 text-brand-600 dark:bg-brand-900 dark:text-brand-300">
              <Icon size={24} />
            </div>
            <div>
              <p className="text-sm text-gray-500 dark:text-gray-400">{label}</p>
              <p className="text-xl font-bold dark:text-gray-100">{value}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="card">
          <h3 className="mb-4 font-semibold dark:text-gray-200">Tendencia mensual (6 meses)</h3>
          {data.tendenciaMensual.length === 0 ? (
            <EmptyState message="Sin datos suficientes" />
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={data.tendenciaMensual}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis dataKey="mes" tick={{ fontSize: 12 }} stroke="#9ca3af" />
                <YAxis yAxisId="left" tick={{ fontSize: 12 }} stroke="#9ca3af" />
                <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 12 }} stroke="#9ca3af" />
                <Tooltip
                  contentStyle={{ fontSize: 12, borderRadius: 8 }}
                  formatter={(value, name) => [
                    name === "ingresos" ? formatMonto(Number(value)) : String(value),
                    name === "ingresos" ? "Ingresos" : "Órdenes",
                  ]}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="ordenes"
                  name="Órdenes"
                  stroke="#4f46e5"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="ingresos"
                  name="ingresos"
                  stroke="#22c55e"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="card">
          <h3 className="mb-4 font-semibold dark:text-gray-200">Órdenes por estado</h3>
          {totalEstado === 0 ? (
            <EmptyState message="No hay órdenes" />
          ) : (
            <>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={estadoChartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} stroke="#9ca3af" />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} stroke="#9ca3af" />
                  <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                  <Bar dataKey="cantidad" radius={[4, 4, 0, 0]}>
                    {estadoChartData.map((e) => (
                      <Cell key={e.name} fill={e.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
              <div className="mt-3 flex flex-wrap gap-3">
                {estadoChartData.map((e) => (
                  <div key={e.name} className="flex items-center gap-1.5 text-xs">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: e.color }} />
                    <span className="dark:text-gray-300">{e.name}: {e.cantidad}</span>
                  </div>
                ))}
              </div>
              <Link to="/ordenes" className="mt-3 inline-block text-sm font-medium text-brand-600 hover:underline dark:text-brand-400">
                Ver todas las órdenes →
              </Link>
            </>
          )}
        </div>

        <div className="card">
          <h3 className="mb-4 font-semibold dark:text-gray-200">Carga por técnico</h3>
          {data.porTecnico.length === 0 ? (
            <EmptyState message="Sin datos de técnicos" />
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart
                data={data.porTecnico}
                layout="vertical"
                margin={{ top: 8, right: 16, left: 8, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12 }} stroke="#9ca3af" />
                <YAxis
                  type="category"
                  dataKey="tecnico"
                  tick={{ fontSize: 12 }}
                  stroke="#9ca3af"
                  width={100}
                />
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                <Bar dataKey="cantidad" name="Órdenes" fill="#4f46e5" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="card flex flex-col gap-4">
          <div className="flex items-center gap-4">
            <div className="rounded-lg bg-brand-50 p-3 text-brand-600 dark:bg-brand-900 dark:text-brand-300">
              <Clock size={24} />
            </div>
            <div>
              <p className="text-sm text-gray-500 dark:text-gray-400">Tiempo promedio de reparación</p>
              <p className="text-xl font-bold dark:text-gray-100">{data.tiempoPromedioHs} hs</p>
            </div>
          </div>
          <div>
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className="font-semibold dark:text-gray-200">Alertas de stock</h3>
              {data.repuestosBajos.length > 0 && (
                <button className="btn-secondary !px-2.5 !py-1 !text-xs" onClick={notificarStock}>
                  <MessageCircle size={14} /> Notificar
                </button>
              )}
            </div>
            {data.repuestosBajos.length === 0 ? (
              <EmptyState message="Todo el stock está en orden" />
            ) : (
              <div className="space-y-2">
                {data.repuestosBajos.map((r) => {
                  const critico = r.severidad === "CRITICO";
                  return (
                    <div key={r.id} className={`flex items-center justify-between rounded-lg px-3 py-2 ${critico ? "bg-red-50 dark:bg-red-900/30" : "bg-amber-50 dark:bg-amber-900/30"}`}>
                      <div className="flex items-center gap-2 text-sm">
                        <AlertTriangle size={16} className={critico ? "text-red-600 dark:text-red-400" : "text-amber-600 dark:text-amber-400"} />
                        <span className="font-medium dark:text-gray-200">{r.nombre}</span>
                        <span className={`text-xs font-semibold ${critico ? "text-red-600 dark:text-red-400" : "text-amber-600 dark:text-amber-400"}`}>
                          {critico ? "Crítico" : "Stock bajo"}
                        </span>
                      </div>
                      <span className={`text-sm ${critico ? "text-red-700 dark:text-red-300" : "text-amber-700 dark:text-amber-300"}`}>
                        {r.stock} (faltan {r.faltante})
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
