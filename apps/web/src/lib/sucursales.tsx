import { createContext, useContext, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "./api";

export type Sucursal = {
  id: number;
  nombre: string;
  direccion: string;
  telefono: string;
  activa: boolean;
  _count?: { ordenes: number; usuarios: number };
};

const SucursalContext = createContext<{
  sucursales: Sucursal[] | undefined;
  isLoading: boolean;
  isError: boolean;
  error: unknown;
}>({
  sucursales: undefined,
  isLoading: true,
  isError: false,
  error: null,
});

export function SucursalProvider({ children }: { children: ReactNode }) {
  const hasToken = !!localStorage.getItem("token");
  const { data: sucursales, isLoading, isError, error } = useQuery({
    queryKey: ["sucursales"],
    queryFn: async () => (await api.get<Sucursal[]>("/sucursales")).data,
    enabled: hasToken,
  });
  return (
    <SucursalContext.Provider value={{ sucursales, isLoading, isError, error }}>
      {children}
    </SucursalContext.Provider>
  );
}

export function useSucursales() {
  return useContext(SucursalContext);
}
