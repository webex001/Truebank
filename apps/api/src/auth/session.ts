import type { Request, RequestHandler, Response } from "express";
import jwt from "jsonwebtoken";
import { config } from "../config";
import { AppError } from "../lib/error";

// The session is a signed JWT in an httpOnly cookie: JavaScript in the page can
// never read it (XSS can't steal it), and SameSite=Lax stops other sites from
// sending it on cross-site POSTs (CSRF).
const COOKIE_NAME = "tb_session";
const SESSION_HOURS = 8;

declare module "express-serve-static-core" {
  interface Request {
    userId?: string;
    /** When the session token expires (ms since epoch). */
    sessionExpiresAt?: number;
  }
}

export function setSession(res: Response, userId: string) {
  const token = jwt.sign({ sub: userId }, config.JWT_SECRET, {
    expiresIn: `${SESSION_HOURS}h`,
  });
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: config.cookieSecure,
    maxAge: SESSION_HOURS * 60 * 60 * 1000,
    path: "/",
  });
}

export function clearSession(res: Response) {
  res.clearCookie(COOKIE_NAME, { path: "/" });
}

function readSession(
  req: Request,
): { userId: string; expiresAt: number } | null {
  const token: unknown = req.cookies?.[COOKIE_NAME];
  if (typeof token !== "string") return null;
  try {
    const payload = jwt.verify(token, config.JWT_SECRET);
    return typeof payload === "object" &&
      typeof payload.sub === "string" &&
      typeof payload.exp === "number"
      ? { userId: payload.sub, expiresAt: payload.exp * 1000 }
      : null;
  } catch {
    return null;
  }
}

export const requireAuth: RequestHandler = (req, _res, next) => {
  const session = readSession(req);
  if (!session) throw new AppError(401, "UNAUTHENTICATED", "Please sign in");
  req.userId = session.userId;
  req.sessionExpiresAt = session.expiresAt;
  next();
};

/** Use in handlers mounted behind requireAuth. */
export function currentUserId(req: Request): string {
  if (!req.userId) throw new AppError(401, "UNAUTHENTICATED", "Please sign in");
  return req.userId;
}
