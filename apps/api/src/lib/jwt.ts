import jwt from "jsonwebtoken";
import type { Rol } from "@repair-store/shared";
import { config } from "../config";

export type TokenPayload = {
  userId: number;
  sucursalId: number;
  rol: Rol;
  nombre: string;
};

export function signToken(payload: TokenPayload): string {
  return jwt.sign(payload, config.jwtSecret, { expiresIn: "12h" });
}

export function verifyToken(token: string): TokenPayload {
  return jwt.verify(token, config.jwtSecret) as TokenPayload;
}
