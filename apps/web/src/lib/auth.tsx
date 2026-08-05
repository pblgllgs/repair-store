import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import type { Rol } from "@repair-store/shared";
import { api } from "./api";

export type UsuarioSesion = {
  id: number;
  nombre: string;
  email: string;
  rol: Rol;
  sucursalId: number;
  sucursal?: { nombre: string };
};

type AuthContextType = {
  usuario: UsuarioSesion | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
};

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<UsuarioSesion | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) return setLoading(false);
    api
      .get("/auth/me")
      .then((res) => setUsuario(res.data.usuario))
      .catch(() => localStorage.removeItem("token"))
      .finally(() => setLoading(false));
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const res = await api.post("/auth/login", { email, password });
    localStorage.setItem("token", res.data.token);
    setUsuario(res.data.usuario);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem("token");
    setUsuario(null);
    location.href = "/login";
  }, []);

  return (
    <AuthContext.Provider value={{ usuario, loading, login, logout }}>{children}</AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth debe usarse dentro de AuthProvider");
  return ctx;
}
