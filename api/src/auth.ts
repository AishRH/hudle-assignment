import bcrypt from "bcryptjs";
import { type Request, type RequestHandler, type Response, Router } from "express";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { prisma } from "./db.js";
import { HttpError, parse } from "./http.js";

const COOKIE = "session";
const WEEK_MS = 7 * 86_400_000;
const LOGIN_WINDOW_MS = 15 * 60_000;
const MAX_FAILED_LOGINS = 10;
const failedLogins = new Map<string, number[]>();

function checkLoginLimit(email: string) {
  const cutoff = Date.now() - LOGIN_WINDOW_MS;
  const recent = (failedLogins.get(email) ?? []).filter((t) => t > cutoff);
  if (recent.length >= MAX_FAILED_LOGINS) {
    failedLogins.set(email, recent);
    throw new HttpError(429, "Too many login attempts. Please wait a few minutes.");
  }
  if (recent.length) failedLogins.set(email, recent);
  else failedLogins.delete(email);
}

function recordFailedLogin(email: string) {
  const cutoff = Date.now() - LOGIN_WINDOW_MS;
  const recent = (failedLogins.get(email) ?? []).filter((t) => t > cutoff);
  recent.push(Date.now());
  failedLogins.set(email, recent);
}

export function secret() {
  const value = process.env.SESSION_SECRET;
  if (value) return value;
  if (process.env.NODE_ENV === "production") throw new Error("SESSION_SECRET is not set");
  return "local-development-secret";
}

const cookieOptions = () => ({
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production" && process.env.COOKIE_SECURE !== "false",
});

const publicUser = { id: true, name: true, email: true, role: true } as const;

async function currentUser(req: Request) {
  const token = req.cookies[COOKIE];
  if (!token) return null;
  let userId: string;
  try {
    userId = (jwt.verify(token, secret(), { algorithms: ["HS256"] }) as { sub: string }).sub;
  } catch {
    return null;
  }
  return prisma.user.findUnique({ where: { id: userId }, select: publicUser });
}

function startSession(res: Response, userId: string) {
  const token = jwt.sign({ sub: userId }, secret(), { expiresIn: "7d" });
  res.cookie(COOKIE, token, { ...cookieOptions(), maxAge: WEEK_MS });
}

export const requireUser: RequestHandler = async (req, res, next) => {
  const user = await currentUser(req);
  if (!user) throw new HttpError(401, "Please log in");
  res.locals.user = user;
  next();
};

export const requireAdmin: RequestHandler = async (req, res, next) => {
  const user = await currentUser(req);
  if (!user) throw new HttpError(401, "Please log in");
  if (user.role !== "ADMIN") throw new HttpError(403, "Admins only");
  res.locals.user = user;
  next();
};

const email = z.string().trim().toLowerCase().pipe(z.email());
const registration = z.object({
  name: z.string().trim().min(1).max(80),
  email,
  password: z.string().min(8).max(72),
});
const credentials = z.object({ email, password: z.string().min(1).max(72) });

export const authRouter = Router();

authRouter.post("/register", async (req, res) => {
  const { password, ...data } = parse(registration, req.body);
  const passwordHash = await bcrypt.hash(password, 10);
  const user = await prisma.user.create({ data: { ...data, passwordHash }, select: publicUser }).catch((error) => {
    if (error.code === "P2002") throw new HttpError(409, "That email is already registered");
    throw error;
  });
  startSession(res, user.id);
  res.status(201).json({ user });
});

authRouter.post("/login", async (req, res) => {
  const input = parse(credentials, req.body);
  checkLoginLimit(input.email);
  const found = await prisma.user.findUnique({ where: { email: input.email } });
  if (!found || !(await bcrypt.compare(input.password, found.passwordHash))) {
    recordFailedLogin(input.email);
    throw new HttpError(401, "Wrong email or password");
  }
  failedLogins.delete(input.email);
  startSession(res, found.id);
  res.json({ user: { id: found.id, name: found.name, email: found.email, role: found.role } });
});

authRouter.post("/logout", (_req, res) => {
  res.clearCookie(COOKIE, cookieOptions());
  res.status(204).end();
});

authRouter.get("/me", async (req, res) => {
  res.json({ user: await currentUser(req) });
});
