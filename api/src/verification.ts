import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { prisma } from "./db.js";
import { HttpError } from "./http.js";

const CODE_LIFE_MS = 10 * 60_000;
const RESEND_AFTER_MS = 60_000;
const MAX_ATTEMPTS = 5;

/** Codes are only asked for once an email service is configured. */
export const emailVerificationEnabled = () => Boolean(process.env.BREVO_API_KEY && process.env.MAIL_FROM);

const hash = (email: string, code: string, key: string) => createHmac("sha256", key).update(`${email}:${code}`).digest("hex");

async function sendMail(to: string, subject: string, textContent: string) {
  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": process.env.BREVO_API_KEY!, "Content-Type": "application/json" },
    body: JSON.stringify({ sender: { name: "PlaySlot", email: process.env.MAIL_FROM }, to: [{ email: to }], subject, textContent }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Brevo replied ${res.status}: ${await res.text()}`);
}

export async function sendCode(email: string, key: string) {
  const previous = await prisma.emailCode.findUnique({ where: { email } });
  if (previous && Date.now() - previous.sentAt.getTime() < RESEND_AFTER_MS) {
    throw new HttpError(429, "A code was just sent. Please wait a minute before asking again.");
  }
  const code = String(randomInt(1_000_000)).padStart(6, "0");
  const data = { codeHash: hash(email, code, key), expiresAt: new Date(Date.now() + CODE_LIFE_MS), sentAt: new Date(), attempts: 0 };
  await prisma.emailCode.upsert({ where: { email }, update: data, create: { email, ...data } });
  try {
    await sendMail(email, "Your PlaySlot code", `Your PlaySlot verification code is ${code}. It works for 10 minutes.`);
  } catch (error) {
    console.error(error);
    await prisma.emailCode.delete({ where: { email } });
    throw new HttpError(502, "We couldn't send the email. Please try again.");
  }
}

/** Throws unless the code is the current one for this address. */
export async function checkCode(email: string, code: string, key: string) {
  // Count the attempt first, so parallel guesses cannot get past the limit
  const { count } = await prisma.emailCode.updateMany({
    where: { email, attempts: { lt: MAX_ATTEMPTS }, expiresAt: { gt: new Date() } },
    data: { attempts: { increment: 1 } },
  });
  if (!count) throw new HttpError(400, "That code has expired. Ask for a new one.");
  const stored = await prisma.emailCode.findUniqueOrThrow({ where: { email } });
  if (!timingSafeEqual(Buffer.from(stored.codeHash), Buffer.from(hash(email, code, key)))) {
    throw new HttpError(400, "That code is not right");
  }
}
