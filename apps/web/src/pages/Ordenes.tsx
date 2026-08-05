import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { Plus, Eye, Download } from "lucide-react";
import { api } from "@/lib/api";
import { BadgeEstadoOrden, BadgeEstadoPago, EmptyState, Spinner, formatFecha, formatMonto } from "@/components/ui";
import { downloadBlob } from "@/lib/download";
import type { EstadoOrden } from "@repair-store/shared";

export type Orden = {
  id: number;
  numero: number;
  estado: EstadoOrden;
  estadoPago: string;
  descripcion: string;
  creadoAt: string;
  total: number;
  pagado: number;
  cliente: { nombre: string; telefono: string };
  tecnico?: { nombre: string } | null;
};

export default function Ordenes() {
  const navigate = useNavigate();
  const { data: ordenes, isLoading } = useQuery({
    queryKey: ["ordenes"],
    queryFn: async () => (await api.get<Orden[]>("/ordenes")).data,
  });

  async function exportCSV() {
    try {
      const res = await api.get("/export/ordenes", { responseType: "blob" });
      if (res.data) {
        downloadBlob(res.data, `ordenes-${new Date().toISOString().slice(0, 7)}.csv`);
      }
    } catch (err) {
      console.error(err);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Órdenes de reparación</h1>
        <div className="flex gap-2">
          <button className="btn-secondary" onClick={exportCSV}>
            <Download size={16} /> Exportar CSV
          </button>
          <Link to="/ordenes/nueva" className="btn-primary">
            <Plus size={16} /> Nueva orden
          </Link>
        </div>
      </div>

      {isLoading ? (
        <Spinner />
      ) : !ordenes?.length ? (
        <EmptyState message="No hay órdenes registradas" />
      ) : (
        <div className="card overflow-x-auto">
          <table className="table w-full">
            <thead>
              <tr>
                <th>N°</th>
                <th>Cliente</th>
                <th>Equipo / Problema</th>
                <th>Estado</th>
                <th>Pago</th>
                <th>Total</th>
                <th>Recibida</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {ordenes.map((o) => (
                <tr key={o.id} className="border-t border-gray-100 hover:bg-gray-50">
                  <td className="font-semibold text-brand-600">#{o.numero}</td>
                  <td>
                    <div className="font-medium">{o.cliente.nombre}</div>
                    <div className="text-xs text-gray-400">{o.cliente.telefono}</div>
                  </td>
                  <td className="max-w-[220px] truncate">{o.descripcion}</td>
                  <td><BadgeEstadoOrden estado={o.estado} /></td>
                  <td><BadgeEstadoPago estado={o.estadoPago as never} /></td>
                  <td className="font-semibold">{formatMonto(o.total)}</td>
                  <td className="text-xs text-gray-500">{formatFecha(o.creadoAt)}</td>
                  <td>
                    <button className="btn-secondary !px-2.5 !py-1.5" onClick={() => navigate(`/ordenes/${o.id}`)}>
                      <Eye size={15} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
