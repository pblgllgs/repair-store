import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { api } from "@/lib/api";
import { EmptyState, Spinner, formatFecha, formatMonto } from "@/components/ui";

type Pago = {
  id: number;
  monto: number;
  tipoPago: string;
  creadoAt: string;
  usuario?: { nombre: string };
  orden: { id: number; numero: number; estado: string; cliente: { nombre: string } };
};

export default function Pagos() {
  const navigate = useNavigate();
  const { data: pagos, isLoading } = useQuery({
    queryKey: ["pagos"],
    queryFn: async () => (await api.get<Pago[]>("/pagos")).data,
  });

  const total = (pagos ?? []).reduce((s, p) => s + p.monto, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Pagos</h1>
        <div className="card !py-2 text-right">
          <p className="text-xs text-gray-500">Total registrado</p>
          <p className="text-lg font-bold text-emerald-600">{formatMonto(total)}</p>
        </div>
      </div>

      {isLoading ? (
        <Spinner />
      ) : !pagos?.length ? (
        <EmptyState message="No hay pagos registrados" />
      ) : (
        <div className="card overflow-x-auto">
          <table className="table w-full">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Orden</th>
                <th>Cliente</th>
                <th>Tipo</th>
                <th>Cobrado por</th>
                <th>Monto</th>
              </tr>
            </thead>
            <tbody>
              {pagos.map((p) => (
                <tr
                  key={p.id}
                  className="cursor-pointer border-t border-gray-100 hover:bg-gray-50"
                  onClick={() => navigate(`/ordenes/${p.orden.id}`)}
                >
                  <td>{formatFecha(p.creadoAt)}</td>
                  <td className="font-semibold text-brand-600">#{p.orden.numero}</td>
                  <td>{p.orden.cliente.nombre}</td>
                  <td>{p.tipoPago}</td>
                  <td className="text-gray-500">{p.usuario?.nombre}</td>
                  <td className="font-semibold">{formatMonto(p.monto)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
