import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { randomBytes } from "crypto";

const prisma = new PrismaClient();

function codigo(): string {
  return randomBytes(6).toString("hex").toUpperCase();
}

async function main() {
  console.log("Limpiando base de datos...");
  await prisma.falla.deleteMany();
  await prisma.factura.deleteMany();
  await prisma.pago.deleteMany();
  await prisma.itemOrden.deleteMany();
  await prisma.orden.deleteMany();
  await prisma.movimientoStock.deleteMany();
  await prisma.repuesto.deleteMany();
  await prisma.cliente.deleteMany();
  await prisma.usuario.deleteMany();
  await prisma.transaccion.deleteMany();
  await prisma.sucursal.deleteMany();

  console.log("Creando sucursales...");
  const central = await prisma.sucursal.create({
    data: { nombre: "Sucursal Central", direccion: "Av. Principal 123", telefono: "555-0100" },
  });
  const norte = await prisma.sucursal.create({
    data: { nombre: "Sucursal Norte", direccion: "Calle Norte 456", telefono: "555-0200" },
  });

  const admin = bcrypt.hashSync("admin123", 10);
  const pass123 = bcrypt.hashSync("usuario123", 10);

  console.log("Creando usuarios...");
  await prisma.usuario.create({
    data: {
      nombre: "Administrador",
      email: "admin@repair.com",
      password: admin,
      rol: "ADMIN",
      sucursalId: central.id,
    },
  });
  await prisma.usuario.create({
    data: { nombre: "Gerente Norte", email: "gerente@repair.com", password: pass123, rol: "GERENTE", sucursalId: norte.id },
  });
  const tec1 = await prisma.usuario.create({
    data: { nombre: "Carlos Técnico", email: "tecnico@repair.com", password: pass123, rol: "TECNICO", sucursalId: central.id },
  });
  await prisma.usuario.create({
    data: { nombre: "Ana Cajera", email: "cajera@repair.com", password: pass123, rol: "CAJERO", sucursalId: central.id },
  });

  console.log("Creando clientes...");
  const juan = await prisma.cliente.create({
    data: { nombre: "Juan Pérez", telefono: "555-1111", email: "juan@mail.com", direccion: "Calle A 1", sucursalId: central.id },
  });
  await prisma.cliente.create({
    data: { nombre: "María López", telefono: "555-2222", email: "maria@mail.com", direccion: "Calle B 2", sucursalId: central.id },
  });

  console.log("Creando repuestos...");
  const pantalla = await prisma.repuesto.create({
    data: { nombre: "Pantalla iPhone 12", precioCompra: 800, precioVenta: 1200, stock: 10, stockMinimo: 3, sucursalId: central.id },
  });
  const bateria = await prisma.repuesto.create({
    data: { nombre: "Batería Samsung S21", precioCompra: 350, precioVenta: 600, stock: 8, stockMinimo: 3, sucursalId: central.id },
  });
  const conector = await prisma.repuesto.create({
    data: { nombre: "Conector de carga USB-C", precioCompra: 120, precioVenta: 250, stock: 4, stockMinimo: 5, sucursalId: central.id },
  });

  console.log("Creando órdenes de ejemplo...");
  const orden1 = await prisma.orden.create({
    data: {
      numero: 1,
      clienteId: juan.id,
      sucursalId: central.id,
      tecnicoId: tec1.id,
      descripcion: "iPhone 12 sin encender",
      diagnostico: "Batería dañada",
      costoManoObra: 400,
      garantia: 30,
      estado: "ENTREGADO",
      entregadoEn: new Date(Date.now() - 5 * 86400000),
      contactoTelefono: juan.telefono,
      codigoSeguimiento: codigo(),
      items: { create: [{ repuestoId: bateria.id, cantidad: 1, precioUnitario: 600, subtotal: 600 }] },
      fallas: { create: { tipo: "REPORTADA", descripcion: "El equipo no enciende aunque lo carga" } },
    },
  });
  await prisma.pago.create({
    data: { ordenId: orden1.id, monto: 1000, tipoPago: "EFECTIVO", metodo: "Efectivo", usuarioId: tec1.id },
  });
  await prisma.orden.update({ where: { id: orden1.id }, data: { estadoPago: "PAGADO" } });
  await prisma.transaccion.create({
    data: { sucursalId: central.id, monto: 1000, concepto: "Orden #1", tipo: "INGRESO" },
  });

  await prisma.orden.create({
    data: {
      numero: 2,
      clienteId: juan.id,
      sucursalId: central.id,
      descripcion: "Samsung S21 pantalla rota",
      diagnostico: "Cambio de pantalla",
      costoManoObra: 500,
      garantia: 30,
      estado: "EN_REPARACION",
      tecnicoId: tec1.id,
      contactoTelefono: juan.telefono,
      codigoSeguimiento: codigo(),
      items: { create: [{ repuestoId: pantalla.id, cantidad: 1, precioUnitario: 1200, subtotal: 1200 }] },
      fallas: {
        create: [
          { tipo: "REPORTADA", descripcion: "La pantalla no muestra imagen tras una caída" },
          { tipo: "DETECTADA", descripcion: "Display y flex dañados, requiere reemplazo completo" },
        ],
      },
    },
  });

  console.log("Seed completado.");

  const sinCodigo = await prisma.orden.findMany({ where: { codigoSeguimiento: null }, select: { id: true } });
  for (const o of sinCodigo) {
    await prisma.orden.update({ where: { id: o.id }, data: { codigoSeguimiento: codigo() } });
  }
  if (sinCodigo.length) console.log(`Asignados ${sinCodigo.length} codigos de seguimiento faltantes.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
