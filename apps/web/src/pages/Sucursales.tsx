import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { api, errorMessage } from "@/lib/api";
import { type Sucursal } from "@/lib/sucursales";
import { Modal } from "@/components/Modal";
import { EmptyState, Spinner } from "@/components/ui";
import { useAuth } from "@/lib/auth";

export default function Sucursales() {
  const { usuario } = useAuth();
  const { data: sucursales, isLoading, isError } = useQuery({
    queryKey: ["sucursales"],
    queryFn: async () => (await api.get<Sucursal[]>("/sucursales")).data,
  });
  const queryClient = useQueryClient();
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({ nombre: "", direccion: "", telefono: "" });
  const [error, setError] = useState("");

  const crear = useMutation({
    mutationFn: (p: typeof form) => api.post("/sucursales", p),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["sucursales"] });
      setModal(false);
      setForm({ nombre: "", direccion: "", telefono: "" });
    },
    onError: (err) => setError(errorMessage(err)),
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    crear.mutate(form);
  }

  if (isError) return <EmptyState message="Error al cargar sucursales" />;
  if (isLoading || !sucursales) return <Spinner />;
  if (usuario?.rol !== "ADMIN") {
    return <EmptyState message="Solo administradores pueden ver esta sección" />;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Sucursales</h1>
        <button className="btn-primary" onClick={() => setModal(true)}>
          <Plus size={16} /> Nueva sucursal
        </button>
      </div>

      {!sucursales.length ? (
        <EmptyState message="No hay sucursales" />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {sucursales.map((s: Sucursal) => (
            <div key={s.id} className="card">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold">{s.nombre}</h3>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${s.activa ? "bg-emerald-100 text-emerald-700" : "bg-gray-200 text-gray-600"}`}>
                  {s.activa ? "Activa" : "Inactiva"}
                </span>
              </div>
              <p className="mt-2 text-sm text-gray-500">{s.direccion}</p>
              {s.telefono && <p className="text-sm text-gray-500">{s.telefono}</p>}
              <div className="mt-3 flex gap-4 border-t border-gray-100 pt-3 text-sm text-gray-600">
                <span>{s._count?.usuarios ?? 0} usuarios</span>
                <span>{s._count?.ordenes ?? 0} órdenes</span>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal title="Nueva sucursal" open={modal} onClose={() => setModal(false)}>
        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label className="label">Nombre *</label>
            <input className="input" value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} required />
          </div>
          <div>
            <label className="label">Dirección *</label>
            <input className="input" value={form.direccion} onChange={(e) => setForm({ ...form, direccion: e.target.value })} required />
          </div>
          <div>
            <label className="label">Teléfono</label>
            <input className="input" value={form.telefono} onChange={(e) => setForm({ ...form, telefono: e.target.value })} />
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setModal(false)}>Cancelar</button>
            <button type="submit" className="btn-primary" disabled={crear.isPending}>Guardar</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
