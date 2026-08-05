"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.pagoSchema = exports.cambioEstadoSchema = exports.ordenSchema = exports.itemOrdenSchema = exports.movStockSchema = exports.repuestoSchema = exports.clienteSchema = exports.sucursalSchema = exports.registroUsuarioSchema = exports.loginSchema = exports.TIPOS_PAGO = exports.ESTADOS_PAGO = exports.ESTADOS_ORDEN = exports.ROLES = void 0;
const zod_1 = require("zod");
exports.ROLES = ["ADMIN", "GERENTE", "TECNICO", "CAJERO"];
exports.ESTADOS_ORDEN = [
    "RECIBIDO",
    "EN_REPARACION",
    "ESPERANDO_REPUESTO",
    "LISTO",
    "ENTREGADO",
    "CANCELADA",
];
exports.ESTADOS_PAGO = ["PENDIENTE", "PARCIAL", "PAGADO"];
exports.TIPOS_PAGO = ["EFECTIVO", "TARJETA", "TRANSFERENCIA"];
// ---------- Auth ----------
exports.loginSchema = zod_1.z.object({
    email: zod_1.z.string().email("Email inválido"),
    password: zod_1.z.string().min(6, "La contraseña debe tener al menos 6 caracteres"),
});
exports.registroUsuarioSchema = zod_1.z.object({
    nombre: zod_1.z.string().min(1, "Nombre requerido"),
    email: zod_1.z.string().email("Email inválido"),
    password: zod_1.z.string().min(6, "La contraseña debe tener al menos 6 caracteres"),
    rol: zod_1.z.enum(exports.ROLES),
    sucursalId: zod_1.z.number().int().positive(),
});
// ---------- Sucursales ----------
exports.sucursalSchema = zod_1.z.object({
    nombre: zod_1.z.string().min(1, "Nombre requerido"),
    direccion: zod_1.z.string().min(1, "Dirección requerida"),
    telefono: zod_1.z.string().optional().default(""),
});
// ---------- Clientes ----------
exports.clienteSchema = zod_1.z.object({
    nombre: zod_1.z.string().min(1, "Nombre requerido"),
    telefono: zod_1.z.string().min(1, "Teléfono requerido"),
    email: zod_1.z.string().email("Email inválido").optional().or(zod_1.z.literal("")),
    direccion: zod_1.z.string().optional().default(""),
});
// ---------- Repuestos ----------
exports.repuestoSchema = zod_1.z.object({
    nombre: zod_1.z.string().min(1, "Nombre requerido"),
    descripcion: zod_1.z.string().optional().default(""),
    precioCompra: zod_1.z.number().nonnegative(),
    precioVenta: zod_1.z.number().nonnegative(),
    stockMinimo: zod_1.z.number().int().nonnegative().default(5),
});
exports.movStockSchema = zod_1.z.object({
    repuestoId: zod_1.z.number().int().positive(),
    cantidad: zod_1.z.number().int().positive(),
    tipo: zod_1.z.enum(["INGRESO", "EGRESO"]),
});
// ---------- Órdenes de reparación ----------
exports.itemOrdenSchema = zod_1.z.object({
    repuestoId: zod_1.z.number().int().positive(),
    cantidad: zod_1.z.number().int().positive(),
    precioUnitario: zod_1.z.number().nonnegative(),
});
exports.ordenSchema = zod_1.z.object({
    clienteId: zod_1.z.number().int().positive(),
    descripcion: zod_1.z.string().min(1, "Descripción del equipo requerida"),
    diagnostico: zod_1.z.string().optional().default(""),
    costoManoObra: zod_1.z.number().nonnegative(),
    garantia: zod_1.z.number().int().nonnegative().default(30),
    items: zod_1.z.array(exports.itemOrdenSchema).default([]),
});
exports.cambioEstadoSchema = zod_1.z.object({
    estado: zod_1.z.enum(exports.ESTADOS_ORDEN),
});
// ---------- Pagos ----------
exports.pagoSchema = zod_1.z.object({
    ordenId: zod_1.z.number().int().positive(),
    monto: zod_1.z.number().positive(),
    tipoPago: zod_1.z.enum(exports.TIPOS_PAGO),
    metodo: zod_1.z.string().optional().default(""),
});
