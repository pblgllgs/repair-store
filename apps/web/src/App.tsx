import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider, useAuth } from "@/lib/auth";
import { Layout } from "@/components/Layout";
import Login from "@/pages/Login";
import Dashboard from "@/pages/Dashboard";
import Ordenes from "@/pages/Ordenes";
import NuevaOrden from "@/pages/NuevaOrden";
import OrdenDetalle from "@/pages/OrdenDetalle";
import Clientes from "@/pages/Clientes";
import Repuestos from "@/pages/Repuestos";
import Pagos from "@/pages/Pagos";
import Sucursales from "@/pages/Sucursales";
import Usuarios from "@/pages/Usuarios";
import Backup from "@/pages/Backup";
import Track from "@/pages/Track";

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
});

function Protected() {
  const { usuario, loading } = useAuth();
  if (loading) return <div className="flex min-h-screen items-center justify-center text-gray-500">Cargando...</div>;
  if (!usuario) return <Navigate to="/login" replace />;
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/ordenes" element={<Ordenes />} />
        <Route path="/ordenes/nueva" element={<NuevaOrden />} />
        <Route path="/ordenes/:id" element={<OrdenDetalle />} />
        <Route path="/clientes" element={<Clientes />} />
        <Route path="/repuestos" element={<Repuestos />} />
        <Route path="/pagos" element={<Pagos />} />
        <Route path="/sucursales" element={<Sucursales />} />
        <Route path="/usuarios" element={<Usuarios />} />
        <Route path="/backup" element={<Backup />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route path="/track/:codigo" element={<Track />} />
              <Route path="/*" element={<Protected />} />
            </Routes>
          </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}
