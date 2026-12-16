import crypto from "node:crypto";
import { Router } from "express";
import rateLimit from "express-rate-limit";
import bcrypt from "bcryptjs";
import { z } from "zod";
import type { AdminUser, PrismaClient } from "@prisma/client";
import { env } from "../config/env.js";
import { asyncHandler, HttpError } from "../middlewares/errorHandler.js";
import { requireAdmin, signAdminToken } from "../middlewares/auth.js";
import { sendRecoveryEmail } from "../services/recovery.service.js";
import { buildWhatsAppUrl, normalizeWhatsAppPhone } from "../services/whatsapp.service.js";
import { getStoreSettingsMap } from "./settings.routes.js";

const loginSchema = z.object({
  email: z.string().trim().email("Email inválido"),
  password: z.string().min(1, "La contraseña es obligatoria"),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Ingresá tu contraseña actual"),
  newPassword: z.string().min(8, "La nueva contraseña debe tener al menos 8 caracteres"),
});

const updateAccountSchema = z.object({
  email: z.string().trim().email("Ingresá un Gmail / correo válido").max(180),
  recoveryPhone: z.string().trim().max(30).nullable().optional(),
  currentPassword: z.string().min(1, "Ingresá tu contraseña actual para confirmar"),
});

const forgotPasswordSchema = z.object({
  channel: z.enum(["email", "phone"]),
  identifier: z.string().trim().min(3, "Ingresá tu Gmail o número de teléfono").max(180),
});

const resetPasswordSchema = z.object({
  channel: z.enum(["email", "phone"]),
  identifier: z.string().trim().min(3, "Ingresá tu Gmail o número de teléfono").max(180),
  code: z.string().trim().regex(/^\d{6}$/, "El código debe tener 6 dígitos"),
  newPassword: z.string().min(8, "La nueva contraseña debe tener al menos 8 caracteres"),
});

const RECOVERY_TTL_MS = 15 * 60 * 1000;

async function findAdminByRecoveryIdentifier(
  db: PrismaClient,
  channel: "email" | "phone",
  identifier: string
): Promise<{ user: AdminUser | null; phoneDigits: string | null }> {
  if (channel === "email") {
    const email = identifier.trim().toLowerCase();
    const user = await db.adminUser.findUnique({ where: { email } });
    if (!user || !user.isActive) return { user: null, phoneDigits: null };
    return { user, phoneDigits: null };
  }

  const digits = normalizeWhatsAppPhone(identifier);
  if (digits.length < 8) {
    throw new HttpError(400, "Ingresá un número de teléfono válido con código de área");
  }

  const activeAdmins = await db.adminUser.findMany({ where: { isActive: true } });
  const directMatch = activeAdmins.find(
    (u) => u.recoveryPhone && normalizeWhatsAppPhone(u.recoveryPhone) === digits
  );
  if (directMatch) {
    return { user: directMatch, phoneDigits: digits };
  }

  // Fallback to store WhatsApp phone if admin doesn't have recoveryPhone set yet
  const settings = await getStoreSettingsMap(db);
  if (
    activeAdmins.length > 0 &&
    normalizeWhatsAppPhone(settings.whatsappSalesPhone) === digits
  ) {
    const firstWithoutPhone = activeAdmins.find((u) => !u.recoveryPhone) ?? activeAdmins[0];
    return { user: firstWithoutPhone, phoneDigits: digits };
  }

  return { user: null, phoneDigits: digits };
}

export function createAuthRouter(db: PrismaClient): Router {
  const router = Router();

  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 15,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Demasiados intentos de inicio de sesión. Probá nuevamente en unos minutos." },
  });

  const recoveryLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Demasiados intentos de recuperación. Probá nuevamente en unos minutos." },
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
          recoveryPhone: user.recoveryPhone,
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
        select: {
          id: true,
          email: true,
          name: true,
          recoveryPhone: true,
          role: true,
          isActive: true,
        },
      });
      if (!user || !user.isActive) {
        throw new HttpError(401, "Usuario no encontrado o inactivo");
      }
      res.json({ admin: user });
    })
  );

  router.patch(
    "/account",
    requireAdmin,
    asyncHandler(async (req, res) => {
      const { email, recoveryPhone, currentPassword } = updateAccountSchema.parse(req.body);
      const user = await db.adminUser.findUnique({ where: { id: req.admin!.userId } });
      if (!user) {
        throw new HttpError(404, "Usuario no encontrado");
      }

      const valid = await bcrypt.compare(currentPassword, user.passwordHash);
      if (!valid) {
        throw new HttpError(400, "La contraseña actual no es correcta");
      }

      const normalizedEmail = email.toLowerCase();
      if (normalizedEmail !== user.email) {
        const taken = await db.adminUser.findUnique({ where: { email: normalizedEmail } });
        if (taken && taken.id !== user.id) {
          throw new HttpError(409, "Ese correo ya está en uso por otra cuenta");
        }
      }

      let cleanPhone: string | null = null;
      if (recoveryPhone && recoveryPhone.trim() !== "") {
        cleanPhone = normalizeWhatsAppPhone(recoveryPhone);
        if (cleanPhone.length < 8) {
          throw new HttpError(400, "Ingresá un número de teléfono válido (mín. 8 dígitos)");
        }
      }

      const updated = await db.adminUser.update({
        where: { id: user.id },
        data: {
          email: normalizedEmail,
          recoveryPhone: cleanPhone,
        },
      });

      const token = signAdminToken({
        userId: updated.id,
        email: updated.email,
        role: updated.role,
      });

      res.json({
        token,
        admin: {
          id: updated.id,
          email: updated.email,
          name: updated.name,
          recoveryPhone: updated.recoveryPhone,
          role: updated.role,
        },
        message: "Datos de la cuenta actualizados correctamente",
      });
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

  router.post(
    "/forgot-password",
    recoveryLimiter,
    asyncHandler(async (req, res) => {
      const { channel, identifier } = forgotPasswordSchema.parse(req.body);
      const { user, phoneDigits } = await findAdminByRecoveryIdentifier(db, channel, identifier);

      if (!user) {
        res.json({
          message:
            "Si los datos coinciden con una cuenta administradora, generamos el código de recuperación.",
          channel,
          delivered: false,
        });
        return;
      }

      const code = String(crypto.randomInt(100000, 1000000));
      const resetCodeHash = await bcrypt.hash(code, 10);
      const resetCodeExpiresAt = new Date(Date.now() + RECOVERY_TTL_MS);

      await db.adminUser.update({
        where: { id: user.id },
        data: {
          resetCodeHash,
          resetCodeExpiresAt,
          resetCodeChannel: channel,
        },
      });

      const settings = await getStoreSettingsMap(db);

      if (channel === "email") {
        const emailResult = await sendRecoveryEmail({
          to: user.email,
          storeName: settings.storeName,
          code,
        });

        res.json({
          message: emailResult.sent
            ? `Enviamos un código de 6 dígitos a ${user.email}. Revisá tu casilla (y spam).`
            : "Código de recuperación generado para tu Gmail.",
          channel,
          delivered: true,
          deliveryMode: emailResult.mode,
          ...(env.NODE_ENV !== "production" && !emailResult.sent ? { devCode: code } : {}),
        });
        return;
      }

      const targetPhone = phoneDigits || normalizeWhatsAppPhone(user.recoveryPhone ?? "");
      const whatsappMessage = `Tu código de recuperación para ${settings.storeName} es: ${code} (válido por 15 minutos).`;
      const whatsappUrl = buildWhatsAppUrl(targetPhone, whatsappMessage);

      if (env.NODE_ENV !== "production") {
        console.info(`[Recuperación Teléfono] Código para ${targetPhone}: ${code}`);
      }

      res.json({
        message: "Código de recuperación generado para tu teléfono.",
        channel,
        delivered: true,
        deliveryMode: "whatsapp",
        whatsappUrl,
        ...(env.NODE_ENV !== "production" ? { devCode: code } : {}),
      });
    })
  );

  router.post(
    "/reset-password",
    recoveryLimiter,
    asyncHandler(async (req, res) => {
      const { channel, identifier, code, newPassword } = resetPasswordSchema.parse(req.body);
      const { user } = await findAdminByRecoveryIdentifier(db, channel, identifier);

      if (
        !user ||
        !user.resetCodeHash ||
        !user.resetCodeExpiresAt ||
        user.resetCodeChannel !== channel ||
        user.resetCodeExpiresAt.getTime() < Date.now()
      ) {
        throw new HttpError(400, "Código inválido o expirado");
      }

      const validCode = await bcrypt.compare(code, user.resetCodeHash);
      if (!validCode) {
        throw new HttpError(400, "Código inválido o expirado");
      }

      const passwordHash = await bcrypt.hash(newPassword, 10);
      await db.adminUser.update({
        where: { id: user.id },
        data: {
          passwordHash,
          resetCodeHash: null,
          resetCodeExpiresAt: null,
          resetCodeChannel: null,
        },
      });

      res.json({
        message: "Contraseña restablecida correctamente. Ya podés iniciar sesión.",
      });
    })
  );

  return router;
}
