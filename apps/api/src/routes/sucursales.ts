import { Router } from "express";
import { sucursalSchema } from "@repair-store/shared";
import { prisma } from "../lib/prisma";
import { validate } from "../middleware/validate";
import { authenticate, authorize } from "../middleware/auth";

const router = Router();
router.use(authenticate);

router.get("/", async (_req, res, next) => {
  try {
    const sucursales = await prisma.sucursal.findMany({
      orderBy: { nombre: "asc" },
      include: { _count: { select: { ordenes: true, usuarios: true } } },
    });
    res.json(sucursales);
  } catch (err) {
    next(err);
  }
});

router.post("/", authorize("ADMIN"), validate(sucursalSchema), async (req, res, next) => {
  try {
    const sucursal = await prisma.sucursal.create({ data: req.body });
    res.status(201).json(sucursal);
  } catch (err) {
    next(err);
  }
});

router.patch("/:id", authorize("ADMIN"), validate(sucursalSchema), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const sucursal = await prisma.sucursal.update({ where: { id }, data: req.body });
    res.json(sucursal);
  } catch (err) {
    next(err);
  }
});

export default router;
