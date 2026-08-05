import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, ArrowDownToLine, ArrowUpFromLine, AlertTriangle, Download, MessageCircle } from "lucide-react";
import { api, errorMessage } from "@/lib/api";
import { Modal } from "@/components/Modal";
import { EmptyState, Spinner, formatMonto } from "@/components/ui";
import { downloadBlob } from "@/lib/download";

type Repuesto = {
  id: number;
  nombre: string;
  descripcion: string;
  precioCompra: number;
  precioVenta: number;
  stock: number;
  stockMinimo: number;
};

const repuestoVacio = { nombre: "", descripcion: "", precioCompra: "", precioVenta: "", stockMinimo: "5" };
const movVacio = { repuestoId: "", cantidad: "", tipo: "INGRESO" as "INGRESO" | "EGRESO" };

export default function Repuestos() {
  const queryClient = useQueryClient();
  const [modalRepuesto, setModalRepuesto] = useState(false);
  const [modalMov, setModalMov] = useState(false);
  const [formR, setFormR] = useState(repuestoVacio);
  const [formM, setFormM] = useState(movVacio);
  const [error, setError] = useState("");

  const { data: repuestos, isLoading } = useQuery({
    queryKey: ["repuestos"],
    queryFn: async () => (await api.get<Repuesto[]>("/repuestos")).data,
  });

  const crearRepuesto = useMutation({
    mutationFn: (p: typeof repuestoVacio) =>
      api.post("/repuestos", {
        nombre: p.nombre,
        descripcion: p.descripcion,
        precioCompra: Number(p.precioCompra),
        precioVenta: Number(p.precioVenta),
        stockMinimo: Number(p.stockMinimo),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["repuestos"] });
      setModalRepuesto(false);
      setFormR(repuestoVacio);
    },
    onError: (err) => setError(errorMessage(err)),
  });

  const movimiento = useMutation({
    mutationFn: (p: typeof movVacio) =>
      api.post("/repuestos/movimiento", { repuestoId: Number(p.repuestoId), cantidad: Number(p.cantidad), tipo: p.tipo }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["repuestos"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      setModalMov(false);
      setFormM(movVacio);
    },
    onError: (err) => setError(errorMessage(err)),
  });

  function onSubmitRepuesto(e: FormEvent) {
    e.preventDefault();
    setError("");
    crearRepuesto.mutate(formR);
  }

  function onSubmitMov(e: FormEvent) {
    e.preventDefault();
    setError("");
    movimiento.mutate(formM);
  }

  async function exportCSV() {
    try {
      const res = await api.get("/export/repuestos", { responseType: "blob" });
      if (res.data) {
        downloadBlob(res.data, `repuestos-${new Date().toISOString().slice(0, 7)}.csv`);
      }
    } catch (err) {
      console.error(err);
    }
  }

  const conAlerta = (repuestos ?? []).filter((r) => r.stock <= r.stockMinimo).length;

  const notificarStock = useMutation({
    mutationFn: async () => (await api.post<{ link: string }>("/repuestos/notificar-stock")).data,
    onSuccess: (data) => {
      if (data.link) window.open(data.link, "_blank", "noopener,noreferrer");
    },
    onError: (err) => setError(errorMessage(err)),
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Repuestos</h1>
          {conAlerta > 0 && (
            <p className="mt-1 flex items-center gap-1 text-sm font-medium text-amber-600">
              <AlertTriangle size={14} /> {conAlerta} repuesto(s) con stock bajo
            </p>
          )}
        </div>
        <div className="flex gap-2">
          <button className="btn-secondary" onClick={exportCSV}>
            <Download size={16} /> Exportar CSV
          </button>
          {conAlerta > 0 && (
            <button className="btn-secondary" onClick={() => notificarStock.mutate()} disabled={notificarStock.isPending}>
              <MessageCircle size={16} /> Notificar WhatsApp
            </button>
          )}
          <button className="btn-secondary" onClick={() => setModalMov(true)}>
            <ArrowDownToLine size={16} /> Movimiento
          </button>
          <button className="btn-primary" onClick={() => setModalRepuesto(true)}>
            <Plus size={16} /> Nuevo repuesto
          </button>
        </div>
      </div>

      {isLoading ? (
        <Spinner />
      ) : !repuestos?.length ? (
        <EmptyState message="No hay repuestos" />
      ) : (
        <div className="card overflow-x-auto">
          <table className="table w-full">
            <thead>
              <tr>
                <th>Repuesto</th>
                <th>P. compra</th>
                <th>P. venta</th>
                <th>Stock</th>
                <th>Mínimo</th>
              </tr>
            </thead>
            <tbody>
              {repuestos.map((r) => {
                const critico = r.stock === 0;
                const bajo = r.stock <= r.stockMinimo;
                return (
                  <tr key={r.id} className={`border-t border-gray-100 ${bajo ? (critico ? "bg-red-50/60 dark:bg-red-950/20" : "bg-amber-50/60 dark:bg-amber-950/20") : ""}`}>
                    <td className="font-medium">{r.nombre}</td>
                    <td>{formatMonto(r.precioCompra)}</td>
                    <td className="font-semibold">{formatMonto(r.precioVenta)}</td>
                    <td>
                      <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        critico
                          ? "bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300"
                          : bajo
                            ? "bg-amber-100 text-amber-700 dark:bg-amber-900 dark:text-amber-300"
                            : "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300"
                      }`}>
                        {r.stock}
                      </span>
                      {bajo && (
                        <span className={`ml-2 text-xs font-semibold ${critico ? "text-red-600 dark:text-red-400" : "text-amber-600 dark:text-amber-400"}`}>
                          {critico ? "Crítico" : "Stock bajo"}
                        </span>
                      )}
                    </td>
                    <td className="text-gray-500">{r.stockMinimo}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Modal title="Nuevo repuesto" open={modalRepuesto} onClose={() => setModalRepuesto(false)}>
        <form onSubmit={onSubmitRepuesto} className="space-y-4">
          <div>
            <label className="label">Nombre *</label>
            <input className="input" value={formR.nombre} onChange={(e) => setFormR({ ...formR, nombre: e.target.value })} required />
          </div>
          <div>
            <label className="label">Descripción</label>
            <input className="input" value={formR.descripcion} onChange={(e) => setFormR({ ...formR, descripcion: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Precio compra *</label>
              <input type="number" min={0} className="input" value={formR.precioCompra} onChange={(e) => setFormR({ ...formR, precioCompra: e.target.value })} required />
            </div>
            <div>
              <label className="label">Precio venta *</label>
              <input type="number" min={0} className="input" value={formR.precioVenta} onChange={(e) => setFormR({ ...formR, precioVenta: e.target.value })} required />
            </div>
          </div>
          <div>
            <label className="label">Stock mínimo</label>
            <input type="number" min={0} className="input" value={formR.stockMinimo} onChange={(e) => setFormR({ ...formR, stockMinimo: e.target.value })} />
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setModalRepuesto(false)}>Cancelar</button>
            <button type="submit" className="btn-primary" disabled={crearRepuesto.isPending}>Guardar</button>
          </div>
        </form>
      </Modal>

      <Modal title="Movimiento de stock" open={modalMov} onClose={() => setModalMov(false)}>
        <form onSubmit={onSubmitMov} className="space-y-4">
          <div>
            <label className="label">Repuesto *</label>
            <select className="input" value={formM.repuestoId} onChange={(e) => setFormM({ ...formM, repuestoId: e.target.value })} required>
              <option value="">Seleccionar...</option>
              {(repuestos ?? []).map((r) => (
                <option key={r.id} value={r.id}>{r.nombre} (stock {r.stock})</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Tipo</label>
              <select className="input" value={formM.tipo} onChange={(e) => setFormM({ ...formM, tipo: e.target.value as typeof formM.tipo })}>
                <option value="INGRESO">Ingreso</option>
                <option value="EGRESO">Egreso</option>
              </select>
            </div>
            <div>
              <label className="label">Cantidad *</label>
              <input type="number" min={1} className="input" value={formM.cantidad} onChange={(e) => setFormM({ ...formM, cantidad: e.target.value })} required />
            </div>
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setModalMov(false)}>Cancelar</button>
            <button type="submit" className="btn-primary" disabled={movimiento.isPending}>
              {formM.tipo === "INGRESO" ? <ArrowDownToLine size={16} /> : <ArrowUpFromLine size={16} />}
              Aplicar
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
