import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { Plus, Trash2, ArrowLeft } from "lucide-react";
import { api, errorMessage } from "@/lib/api";
import { Spinner } from "@/components/ui";

type Cliente = { id: number; nombre: string; telefono: string };
type Repuesto = { id: number; nombre: string; precioVenta: number; stock: number };

type ItemForm = { repuestoId: number | null; cantidad: number; precioUnitario: number };

export default function NuevaOrden() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    clienteId: "",
    descripcion: "",
    diagnostico: "",
    fallaReportada: "",
    costoManoObra: "",
    garantia: "30",
    usaGarantia: false,
  });
  const [items, setItems] = useState<ItemForm[]>([]);

  const { data: clientes, isLoading: loadingClientes } = useQuery({
    queryKey: ["clientes"],
    queryFn: async () => (await api.get<Cliente[]>("/clientes")).data,
  });
  const { data: repuestos } = useQuery({
    queryKey: ["repuestos"],
    queryFn: async () => (await api.get<Repuesto[]>("/repuestos")).data,
  });

  const crear = useMutation({
    mutationFn: (payload: unknown) => api.post("/ordenes", payload),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["ordenes"] });
      queryClient.invalidateQueries({ queryKey: ["repuestos"] });
      navigate(`/ordenes/${res.data.id}`);
    },
    onError: (err) => setError(errorMessage(err)),
  });

  function addItem() {
    setItems([...items, { repuestoId: null, cantidad: 1, precioUnitario: 0 }]);
  }

  function updateItem(i: number, patch: Partial<ItemForm>) {
    setItems(items.map((it, idx) => (idx === i ? { ...it, ...patch } : it)));
  }

  function totalItems() {
    return items.reduce((s, it) => s + (it.repuestoId ? it.cantidad * it.precioUnitario : 0), 0);
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    const itemsValidos = items
      .filter((it) => it.repuestoId)
      .map((it) => ({
        repuestoId: Number(it.repuestoId),
        cantidad: Number(it.cantidad),
        precioUnitario: Number(it.precioUnitario),
      }));
    crear.mutate({
      clienteId: Number(form.clienteId),
      descripcion: form.descripcion,
      diagnostico: form.diagnostico,
      fallaReportada: form.fallaReportada,
      costoManoObra: Number(form.costoManoObra || 0),
      garantia: Number(form.garantia || 30),
      usaGarantia: form.usaGarantia,
      items: itemsValidos,
    });
  }

  if (loadingClientes) return <Spinner />;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link to="/ordenes" className="inline-flex items-center gap-2 text-sm text-gray-500 hover:text-gray-700">
        <ArrowLeft size={16} /> Volver a órdenes
      </Link>
      <h1 className="text-2xl font-bold">Nueva orden de reparación</h1>

      <form onSubmit={onSubmit} className="space-y-6">
        <div className="card space-y-4">
          <h3 className="font-semibold">Datos del equipo</h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label">Cliente *</label>
              <select
                className="input"
                value={form.clienteId}
                onChange={(e) => setForm({ ...form, clienteId: e.target.value })}
                required
              >
                <option value="">Seleccionar...</option>
                {(clientes ?? []).map((c) => (
                  <option key={c.id} value={c.id}>{c.nombre} · {c.telefono}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Garantía (días)</label>
              <input type="number" min={0} className="input" value={form.garantia} onChange={(e) => setForm({ ...form, garantia: e.target.value })} />
            </div>
            <div className="sm:col-span-2">
              <label className="label">Equipo / Problema *</label>
              <input className="input" value={form.descripcion} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} placeholder="Ej: iPhone 12 no enciende" required />
            </div>
            <div className="sm:col-span-2">
              <label className="label">Falla reportada</label>
              <textarea className="input" rows={2} value={form.fallaReportada} onChange={(e) => setForm({ ...form, fallaReportada: e.target.value })} placeholder="Ej: Se apaga solo, no carga la batería" />
            </div>
            <div className="sm:col-span-2">
              <label className="label">Diagnóstico</label>
              <textarea className="input" rows={2} value={form.diagnostico} onChange={(e) => setForm({ ...form, diagnostico: e.target.value })} />
            </div>
            <div>
              <label className="label">Costo de mano de obra</label>
              <input type="number" min={0} className="input" value={form.costoManoObra} onChange={(e) => setForm({ ...form, costoManoObra: e.target.value })} />
            </div>
            <label className="flex items-center gap-2 pt-6 text-sm text-gray-700 dark:text-gray-300">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-gray-300 text-brand-600"
                checked={form.usaGarantia}
                onChange={(e) => setForm({ ...form, usaGarantia: e.target.checked })}
              />
              Entra por garantía de una reparación anterior
            </label>
          </div>
        </div>

        <div className="card space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold">Repuestos</h3>
            <button type="button" className="btn-secondary" onClick={addItem}>
              <Plus size={16} /> Agregar
            </button>
          </div>

          {items.length === 0 && <p className="text-sm text-gray-500">Sin repuestos (solo mano de obra).</p>}

          <div className="space-y-3">
            {items.map((it, i) => (
              <div key={i} className="grid grid-cols-12 items-end gap-2">
                <div className="col-span-5">
                  <label className="label">Repuesto</label>
                  <select
                    className="input"
                    value={it.repuestoId ?? ""}
                    onChange={(e) => {
                      const id = Number(e.target.value);
                      const r = (repuestos ?? []).find((x) => x.id === id);
                      updateItem(i, { repuestoId: id, precioUnitario: r?.precioVenta ?? 0 });
                    }}
                  >
                    <option value="">Seleccionar...</option>
                    {(repuestos ?? []).map((r) => (
                      <option key={r.id} value={r.id} disabled={r.stock <= 0}>
                        {r.nombre} (stock {r.stock})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-span-2">
                  <label className="label">Cant.</label>
                  <input type="number" min={1} className="input" value={it.cantidad} onChange={(e) => updateItem(i, { cantidad: Number(e.target.value) })} />
                </div>
                <div className="col-span-3">
                  <label className="label">Precio unit.</label>
                  <input type="number" min={0} className="input" value={it.precioUnitario} onChange={(e) => updateItem(i, { precioUnitario: Number(e.target.value) })} />
                </div>
                <div className="col-span-2">
                  <button type="button" className="btn-danger !px-2.5 !py-2" onClick={() => setItems(items.filter((_, idx) => idx !== i))}>
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-end gap-6 border-t border-gray-100 pt-3">
            <span className="text-sm text-gray-500">Total repuestos</span>
            <span className="text-lg font-bold">{new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).format(totalItems())}</span>
          </div>
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <div className="flex justify-end gap-2">
          <Link to="/ordenes" className="btn-secondary">Cancelar</Link>
          <button type="submit" className="btn-primary" disabled={crear.isPending || !form.clienteId}>
            {crear.isPending ? "Creando..." : "Crear orden"}
          </button>
        </div>
      </form>
    </div>
  );
}
