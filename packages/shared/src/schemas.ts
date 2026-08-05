import { z } from "zod";

export const ROLES = ["ADMIN", "GERENTE", "TECNICO", "CAJERO"] as const;
export type Rol = (typeof ROLES)[number];

export const ESTADOS_ORDEN = [
  "RECIBIDO",
  "EN_REPARACION",
  "ESPERANDO_REPUESTO",
  "LISTO",
  "ENTREGADO",
  "CANCELADA",
] as const;
export type EstadoOrden = (typeof ESTADOS_ORDEN)[number];

export const ESTADOS_PAGO = ["PENDIENTE", "PARCIAL", "PAGADO"] as const;
export type EstadoPago = (typeof ESTADOS_PAGO)[number];

export const TIPOS_PAGO = ["EFECTIVO", "TARJETA", "TRANSFERENCIA"] as const;
export type TipoPago = (typeof TIPOS_PAGO)[number];

// ---------- Auth ----------

export const loginSchema = z.object({
  email: z.string().email("Email inválido"),
  password: z.string().min(6, "La contraseña debe tener al menos 6 caracteres"),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const registroUsuarioSchema = z.object({
  nombre: z.string().min(1, "Nombre requerido"),
  email: z.string().email("Email inválido"),
  password: z.string().min(6, "La contraseña debe tener al menos 6 caracteres"),
  rol: z.enum(ROLES),
  sucursalId: z.number().int().positive(),
});
export type RegistroUsuarioInput = z.infer<typeof registroUsuarioSchema>;

// ---------- Sucursales ----------

export const sucursalSchema = z.object({
  nombre: z.string().min(1, "Nombre requerido"),
  direccion: z.string().min(1, "Dirección requerida"),
  telefono: z.string().optional().default(""),
});
export type SucursalInput = z.infer<typeof sucursalSchema>;

// ---------- Clientes ----------

export const clienteSchema = z.object({
  nombre: z.string().min(1, "Nombre requerido"),
  telefono: z.string().min(1, "Teléfono requerido"),
  email: z.string().email("Email inválido").optional().or(z.literal("")),
  direccion: z.string().optional().default(""),
});
export type ClienteInput = z.infer<typeof clienteSchema>;

// ---------- Repuestos ----------

export const repuestoSchema = z.object({
  nombre: z.string().min(1, "Nombre requerido"),
  descripcion: z.string().optional().default(""),
  precioCompra: z.number().nonnegative(),
  precioVenta: z.number().nonnegative(),
  stockMinimo: z.number().int().nonnegative().default(5),
});
export type RepuestoInput = z.infer<typeof repuestoSchema>;

export const movStockSchema = z.object({
  repuestoId: z.number().int().positive(),
  cantidad: z.number().int().positive(),
  tipo: z.enum(["INGRESO", "EGRESO"]),
});
export type MovStockInput = z.infer<typeof movStockSchema>;

// ---------- Órdenes de reparación ----------

export const itemOrdenSchema = z.object({
  repuestoId: z.number().int().positive(),
  cantidad: z.number().int().positive(),
  precioUnitario: z.number().nonnegative(),
});
export type ItemOrdenInput = z.infer<typeof itemOrdenSchema>;

export const ordenSchema = z.object({
  clienteId: z.number().int().positive(),
  descripcion: z.string().min(1, "Descripción del equipo requerida"),
  diagnostico: z.string().optional().default(""),
  fallaReportada: z.string().optional().default(""),
  costoManoObra: z.number().nonnegative(),
  garantia: z.number().int().nonnegative().default(30),
  items: z.array(itemOrdenSchema).default([]),
});
export type OrdenInput = z.infer<typeof ordenSchema>;

export const fallaSchema = z.object({
  tipo: z.enum(["REPORTADA", "DETECTADA"]).default("DETECTADA"),
  descripcion: z.string().min(1, "Descripción de la falla requerida"),
});
export type FallaInput = z.infer<typeof fallaSchema>;

export const cambioEstadoSchema = z.object({
  estado: z.enum(ESTADOS_ORDEN),
});
export type CambioEstadoInput = z.infer<typeof cambioEstadoSchema>;

// ---------- Pagos ----------

export const pagoSchema = z.object({
  ordenId: z.number().int().positive(),
  monto: z.number().positive(),
  tipoPago: z.enum(TIPOS_PAGO),
  metodo: z.string().optional().default(""),
});
export type PagoInput = z.infer<typeof pagoSchema>;

// ---------- Respuestas comunes ----------

export type ApiError = {
  error: string;
  details?: Record<string, unknown>;
};
