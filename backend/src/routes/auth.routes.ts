import { Router } from "express";
import rateLimit from "express-rate-limit";
import bcrypt from "bcryptjs";
import { z } from "zod";
import type { PrismaClient } from "@prisma/client";
import { asyncHandler, HttpError } from "../middlewares/errorHandler.js";
import { requireAdmin, signAdminToken } from "../middlewares/auth.js";

const loginSchema = z.object({
  email: z.string().trim().email("Email inválido"),
  password: z.string().min(1, "La contraseña es obligatoria"),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Ingresá tu contraseña actual"),
  newPassword: z.string().min(8, "La nueva contraseña debe tener al menos 8 caracteres"),
});

export function createAuthRouter(db: PrismaClient): Router {
  const router = Router();

  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 15,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Demasiados intentos de inicio de sesión. Probá nuevamente en unos minutos." },
  });

  router.post(
    "/login",
    loginLimiter,
    asyncHandler(async (req, res) => {
      const { email, password } = loginSchema.parse(req.body);
      const user = await db.adminUser.findUnique({ where: { email: email.toLowerCase() } });

      if (!user || !user.isActive) {
        throw new HttpError(401, "Credenciales inválidas");
      }

      const valid = await bcrypt.compare(password, user.passwordHash);
      if (!valid) {
        throw new HttpError(401, "Credenciales inválidas");
      }

      const token = signAdminToken({
        userId: user.id,
        email: user.email,
        role: user.role,
      });

      res.json({
        token,
        admin: {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
        },
      });
    })
  );

  router.get(
    "/me",
    requireAdmin,
    asyncHandler(async (req, res) => {
      const user = await db.adminUser.findUnique({
        where: { id: req.admin!.userId },
        select: { id: true, email: true, name: true, role: true, isActive: true },
      });
      if (!user || !user.isActive) {
        throw new HttpError(401, "Usuario no encontrado o inactivo");
      }
      res.json({ admin: user });
    })
  );

  router.patch(
    "/password",
    requireAdmin,
    asyncHandler(async (req, res) => {
      const { currentPassword, newPassword } = changePasswordSchema.parse(req.body);
      const user = await db.adminUser.findUnique({ where: { id: req.admin!.userId } });
      if (!user) {
        throw new HttpError(404, "Usuario no encontrado");
      }

      const valid = await bcrypt.compare(currentPassword, user.passwordHash);
      if (!valid) {
        throw new HttpError(400, "La contraseña actual no es correcta");
      }

      const passwordHash = await bcrypt.hash(newPassword, 10);
      await db.adminUser.update({
        where: { id: user.id },
        data: { passwordHash },
      });

      res.json({ message: "Contraseña actualizada correctamente" });
    })
  );

  return router;
}
