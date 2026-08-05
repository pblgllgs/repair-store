import { useState, useEffect } from "react";
import { NavLink, Navigate } from "react-router-dom";
import {
  LayoutDashboard,
  ClipboardList,
  Users,
  Package,
  CreditCard,
  Building2,
  DatabaseBackup,
  LogOut,
  Sun,
  Moon,
  type LucideIcon,
} from "lucide-react";
import { useAuth } from "@/lib/auth";

type NavItem = { to: string; label: string; icon: LucideIcon };

const NAV: NavItem[] = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard },
  { to: "/ordenes", label: "Órdenes", icon: ClipboardList },
  { to: "/clientes", label: "Clientes", icon: Users },
  { to: "/repuestos", label: "Repuestos", icon: Package },
  { to: "/pagos", label: "Pagos", icon: CreditCard },
  { to: "/sucursales", label: "Sucursales", icon: Building2 },
  { to: "/usuarios", label: "Usuarios", icon: Users },
  { to: "/backup", label: "Backup", icon: DatabaseBackup },
];

export function Layout({ children }: { children: React.ReactNode }) {
  const { usuario, logout } = useAuth();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const dark = localStorage.getItem("dark") === "true";
    if (dark) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, []);

  function toggleDark() {
    const isDark = document.documentElement.classList.toggle("dark");
    localStorage.setItem("dark", String(isDark));
  }

  if (!usuario) return <Navigate to="/login" replace />;

  const nav = (
    <nav className="flex h-full flex-col gap-1 p-4">
      <div className="mb-6 px-2">
        <h1 className="text-lg font-bold text-white">🔧 Repair Store</h1>
        <p className="text-xs text-gray-400">
          {usuario.nombre} · {usuario.sucursal?.nombre ?? `Sucursal ${usuario.sucursalId}`}
        </p>
      </div>
      {NAV.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          end={to === "/"}
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              isActive ? "bg-brand-600 text-white" : "text-gray-300 hover:bg-gray-800 hover:text-white"
            }`
          }
        >
          <Icon size={18} />
          {label}
        </NavLink>
      ))}
      <button
        onClick={toggleDark}
        className="mt-auto flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-gray-300 hover:bg-gray-800 hover:text-white"
      >
        {document.documentElement.classList.contains("dark") ? (
          <>
            <Sun size={18} /> Modo claro
          </>
        ) : (
          <>
            <Moon size={18} /> Modo oscuro
          </>
        )}
      </button>
      <button
        onClick={logout}
        className="mt-2 flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-gray-300 hover:bg-gray-800 hover:text-white"
      >
        <LogOut size={18} />
        Cerrar sesión
      </button>
    </nav>
  );

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <aside className="fixed inset-y-0 left-0 hidden w-60 bg-gray-900 lg:block">{nav}</aside>

      <aside
        className={`fixed inset-0 z-40 bg-gray-900 transition-transform lg:hidden ${open ? "" : "-translate-x-full"}`}
      >
        <button className="absolute right-4 top-4 text-gray-300" onClick={() => setOpen(false)}>
          ✕
        </button>
        {nav}
      </aside>

      <div className="lg:pl-60">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-4 border-b border-gray-200 bg-white px-4 lg:hidden dark:border-gray-700 dark:bg-gray-800">
          <button onClick={() => setOpen(true)} className="text-gray-600 dark:text-gray-300">
            ☰
          </button>
          <span className="font-semibold dark:text-gray-100">🔧 Repair Store</span>
        </header>
        <main className="p-4 lg:p-8 dark:text-gray-100">{children}</main>
      </div>
    </div>
  );
}
