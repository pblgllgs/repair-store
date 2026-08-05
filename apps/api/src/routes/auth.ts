import { Router } from "express";
import { loginSchema } from "@repair-store/shared";
import { prisma } from "../lib/prisma";
import { verifyPassword } from "../lib/password";
import { signToken } from "../lib/jwt";
import { validate } from "../middleware/validate";
import { authenticate } from "../middleware/auth";

const router = Router();

router.post("/login", validate(loginSchema), async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const usuario = await prisma.usuario.findUnique({ where: { email } });
    if (!usuario || !usuario.activo) {
      return res.status(401).json({ error: "Credenciales inválidas" });
    }
    const ok = await verifyPassword(password, usuario.password);
    if (!ok) return res.status(401).json({ error: "Credenciales inválidas" });

    const token = signToken({
      userId: usuario.id,
      sucursalId: usuario.sucursalId,
      rol: usuario.rol,
      nombre: usuario.nombre,
    });

    const { password: _pw, ...usuarioPublico } = usuario;
    res.json({ token, usuario: usuarioPublico });
  } catch (err) {
    next(err);
  }
});

router.get("/me", authenticate, async (req, res, next) => {
  try {
    const usuario = await prisma.usuario.findUnique({
      where: { id: req.user!.userId },
      include: { sucursal: true },
    });
    if (!usuario) return res.status(404).json({ error: "Usuario no encontrado" });
    const { password: _pw, ...usuarioPublico } = usuario;
    res.json({ usuario: usuarioPublico });
  } catch (err) {
    next(err);
  }
});

export default router;
