import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { type Request, type RequestHandler, type Response, Router } from "express";
import { OAuth2Client } from "google-auth-library";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { prisma } from "./db.js";
import { fullName, HttpError, parse } from "./http.js";
import { checkCode, emailVerificationEnabled, sendCode } from "./verification.js";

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
  name: fullName,
  email,
  password: z.string().min(8).max(72),
});
const credentials = z.object({ email, password: z.string().min(1).max(72) });

export const authRouter = Router();

// The browser asks which ways of signing up are switched on
authRouter.get("/config", (_req, res) => {
  res.json({ emailVerification: emailVerificationEnabled(), googleClientId: process.env.GOOGLE_CLIENT_ID || null });
});

// One machine may not use our mail quota to send codes to many addresses
const CODES_PER_HOUR = 5;
const codeRequests = new Map<string, number[]>();

function checkCodeLimit(ip: string) {
  const recent = (codeRequests.get(ip) ?? []).filter((t) => t > Date.now() - 3_600_000);
  if (recent.length >= CODES_PER_HOUR) throw new HttpError(429, "Too many codes requested. Please try again later.");
  codeRequests.set(ip, [...recent, Date.now()]);
}

const emailTaken = () => new HttpError(409, "That email is already registered");

authRouter.post("/register/code", async (req, res) => {
  if (!emailVerificationEnabled()) throw new HttpError(404, "Not found");
  const input = parse(z.object({ email }), req.body);
  if (await prisma.user.findUnique({ where: { email: input.email } })) throw emailTaken();
  checkCodeLimit(req.ip ?? "unknown");
  await sendCode(input.email, secret());
  res.status(204).end();
});

authRouter.post("/register", async (req, res) => {
  const { password, ...data } = parse(registration, req.body);
  const verify = emailVerificationEnabled();
  if (verify) {
    const { code } = parse(z.object({ code: z.string().trim().regex(/^[0-9]{6}$/, "enter the 6 digit code") }), req.body);
    await checkCode(data.email, code, secret());
  }
  const passwordHash = await bcrypt.hash(password, 10);
  const user = await prisma.user
    .create({ data: { ...data, passwordHash, emailVerified: verify }, select: publicUser })
    .catch((error) => {
      if (error.code === "P2002") throw emailTaken();
      throw error;
    });
  if (verify) await prisma.emailCode.deleteMany({ where: { email: data.email } });
  startSession(res, user.id);
  res.status(201).json({ user });
});

const google = new OAuth2Client();

authRouter.post("/google", async (req, res) => {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) throw new HttpError(404, "Not found");
  const { credential } = parse(z.object({ credential: z.string().min(1).max(4096) }), req.body);
  const profile = await google
    .verifyIdToken({ idToken: credential, audience: clientId })
    .then((ticket) => ticket.getPayload())
    .catch(() => undefined);
  if (!profile?.email || !profile.email_verified) throw new HttpError(401, "Google sign-in did not work. Please try again.");

  const address = profile.email.toLowerCase();
  // Nobody chose a password for a Google account, so it gets one that no one knows
  const unusablePassword = () => bcrypt.hash(randomBytes(32).toString("base64"), 10);
  let found = await prisma.user.findUnique({ where: { email: address } });
  if (!found) {
    const name = profile.name?.trim().slice(0, 100) || "Player";
    found = await prisma.user.create({ data: { name, email: address, emailVerified: true, passwordHash: await unusablePassword() } });
  } else if (!found.emailVerified && found.role !== "ADMIN") {
    // Whoever made this account never proved the address was theirs, so their password stops working
    found = await prisma.user.update({
      where: { id: found.id },
      data: { emailVerified: true, passwordHash: await unusablePassword() },
    });
  }
  startSession(res, found.id);
  res.json({ user: { id: found.id, name: found.name, email: found.email, role: found.role } });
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
