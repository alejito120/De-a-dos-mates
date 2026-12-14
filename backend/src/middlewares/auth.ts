import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { HttpError } from "./errorHandler.js";

export interface AuthPayload {
  userId: number;
  email: string;
  role: string;
}

declare global {
  namespace Express {
    interface Request {
      admin?: AuthPayload;
    }
  }
}

export function signAdminToken(payload: AuthPayload): string {
  return jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions["expiresIn"],
  });
}

export function hasValidAdminToken(req: Request): boolean {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) return false;
  try {
    const decoded = jwt.verify(authHeader.slice(7).trim(), env.JWT_SECRET) as AuthPayload;
    return Boolean(decoded && decoded.role === "ADMIN");
  } catch {
    return false;
  }
}

export function requireAdmin(req: Request, _res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new HttpError(401, "Autenticación requerida");
  }

  const token = authHeader.slice(7).trim();
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET) as AuthPayload;
    if (!decoded || decoded.role !== "ADMIN") {
      throw new HttpError(403, "Permisos insuficientes");
    }
    req.admin = decoded;
    next();
  } catch (err) {
    if (err instanceof HttpError) throw err;
    throw new HttpError(401, "Sesión inválida o expirada");
  }
}
