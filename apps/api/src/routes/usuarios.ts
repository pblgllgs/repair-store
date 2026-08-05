import { Router } from "express";
import { registroUsuarioSchema } from "@repair-store/shared";
import { prisma } from "../lib/prisma";
import { hashPassword } from "../lib/password";
import { validate } from "../middleware/validate";
import { authenticate, authorize } from "../middleware/auth";

const router = Router();
router.use(authenticate, authorize("ADMIN", "GERENTE"));

router.get("/", async (req, res, next) => {
  try {
    const where =
      req.user!.rol === "ADMIN"
        ? {}
        : { sucursalId: req.user!.sucursalId };
    const usuarios = await prisma.usuario.findMany({
      where,
      select: {
        id: true,
        nombre: true,
        email: true,
        rol: true,
        activo: true,
        sucursalId: true,
        sucursal: { select: { nombre: true } },
        creadoAt: true,
      },
      orderBy: { nombre: "asc" },
    });
    res.json(usuarios);
  } catch (err) {
    next(err);
  }
});

router.post("/", authorize("ADMIN"), validate(registroUsuarioSchema), async (req, res, next) => {
  try {
    const { password, ...data } = req.body;
    const usuario = await prisma.usuario.create({
      data: { ...data, password: await hashPassword(password) },
      select: { id: true, nombre: true, email: true, rol: true, sucursalId: true },
    });
    res.status(201).json(usuario);
  } catch (err: any) {
    if (err.code === "P2002") return res.status(409).json({ error: "El email ya está en uso" });
    next(err);
  }
});

router.patch("/:id", authorize("ADMIN"), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const data: Record<string, unknown> = {};
    if (req.body.activo !== undefined) data.activo = Boolean(req.body.activo);
    if (req.body.rol !== undefined) data.rol = req.body.rol;
    if (req.body.nombre !== undefined) data.nombre = req.body.nombre;
    if (req.body.password) data.password = await hashPassword(req.body.password);

    const usuario = await prisma.usuario.update({
      where: { id },
      data,
      select: { id: true, nombre: true, email: true, rol: true, activo: true, sucursalId: true },
    });
    res.json(usuario);
  } catch (err) {
    next(err);
  }
});

export default router;
