import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import type { Rol } from "@repair-store/shared";
import { api, errorMessage } from "@/lib/api";
import { useSucursales } from "@/lib/sucursales";
import { Modal } from "@/components/Modal";
import { EmptyState, Spinner } from "@/components/ui";
import { useAuth } from "@/lib/auth";

type Usuario = {
  id: number;
  nombre: string;
  email: string;
  rol: Rol;
  activo: boolean;
  sucursalId: number;
  sucursal?: { nombre: string };
};

const vacio = { nombre: "", email: "", password: "", rol: "TECNICO" as Rol, sucursalId: "" };

const ROL_LABEL: Record<Rol, string> = {
  ADMIN: "Admin",
  GERENTE: "Gerente",
  TECNICO: "Técnico",
  CAJERO: "Cajero",
};

export default function Usuarios() {
  const { usuario } = useAuth();
  const { sucursales } = useSucursales();
  const queryClient = useQueryClient();
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState(vacio);
  const [error, setError] = useState("");

  const { data: usuarios, isLoading } = useQuery({
    queryKey: ["usuarios"],
    queryFn: async () => (await api.get<Usuario[]>("/usuarios")).data,
  });

  const crear = useMutation({
    mutationFn: (p: typeof vacio) =>
      api.post("/usuarios", {
        nombre: p.nombre,
        email: p.email,
        password: p.password,
        rol: p.rol,
        sucursalId: Number(p.sucursalId),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["usuarios"] });
      setModal(false);
      setForm(vacio);
    },
    onError: (err) => setError(errorMessage(err)),
  });

  const toggleActivo = useMutation({
    mutationFn: (u: Usuario) => api.patch(`/usuarios/${u.id}`, { activo: !u.activo }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["usuarios"] }),
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    crear.mutate(form);
  }

  if (isLoading) return <Spinner />;
  if (usuario?.rol === "TECNICO" || usuario?.rol === "CAJERO") {
    return <EmptyState message="No tiene permisos para ver usuarios" />;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Usuarios</h1>
        {usuario?.rol === "ADMIN" && (
          <button className="btn-primary" onClick={() => setModal(true)}>
            <Plus size={16} /> Nuevo usuario
          </button>
        )}
      </div>

      {!usuarios?.length ? (
        <EmptyState message="No hay usuarios" />
      ) : (
        <div className="card overflow-x-auto">
          <table className="table w-full">
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Email</th>
                <th>Rol</th>
                <th>Sucursal</th>
                <th>Estado</th>
                {usuario?.rol === "ADMIN" && <th></th>}
              </tr>
            </thead>
            <tbody>
              {usuarios.map((u) => (
                <tr key={u.id} className="border-t border-gray-100">
                  <td className="font-medium">{u.nombre}</td>
                  <td>{u.email}</td>
                  <td>{ROL_LABEL[u.rol]}</td>
                  <td>{u.sucursal?.nombre ?? `Sucursal ${u.sucursalId}`}</td>
                  <td>
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${u.activo ? "bg-emerald-100 text-emerald-700" : "bg-gray-200 text-gray-600"}`}>
                      {u.activo ? "Activo" : "Inactivo"}
                    </span>
                  </td>
                  {usuario?.rol === "ADMIN" && (
                    <td>
                      <button className="btn-secondary !px-2.5 !py-1" onClick={() => toggleActivo.mutate(u)}>
                        {u.activo ? "Desactivar" : "Activar"}
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal title="Nuevo usuario" open={modal} onClose={() => setModal(false)}>
        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label className="label">Nombre *</label>
            <input className="input" value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} required />
          </div>
          <div>
            <label className="label">Email *</label>
            <input type="email" className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
          </div>
          <div>
            <label className="label">Contraseña *</label>
            <input type="password" className="input" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Rol *</label>
              <select className="input" value={form.rol} onChange={(e) => setForm({ ...form, rol: e.target.value as Rol })}>
                <option value="ADMIN">Admin</option>
                <option value="GERENTE">Gerente</option>
                <option value="TECNICO">Técnico</option>
                <option value="CAJERO">Cajero</option>
              </select>
            </div>
            <div>
              <label className="label">Sucursal *</label>
              <select className="input" value={form.sucursalId} onChange={(e) => setForm({ ...form, sucursalId: e.target.value })} required>
                <option value="">Seleccionar...</option>
                {(sucursales ?? []).map((s) => (
                  <option key={s.id} value={s.id}>{s.nombre}</option>
                ))}
              </select>
            </div>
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
