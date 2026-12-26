import type { ErrorRequestHandler } from "express";
import { z } from "zod";

/** Letters in any language (with their vowel marks), spaces, hyphens and apostrophes. */
export const fullName = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .regex(/^\p{L}[\p{L}\p{M}\u200C\u200D '’-]*$/u, "use letters, spaces, hyphens and apostrophes only");

export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export function parse<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  const issue = result.error.issues[0]!;
  throw new HttpError(400, `${issue.path.join(".") || "request"}: ${issue.message}`);
}

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof HttpError) return void res.status(error.status).json({ error: error.message });
  // Prisma: unique constraint, missing record
  if (error.code === "P2002") return void res.status(409).json({ error: "That already exists" });
  if (error.code === "P2025") return void res.status(404).json({ error: "Not found" });
  // Errors from express.json() carry their own 4xx status
  if (error.status >= 400 && error.status < 500) return void res.status(error.status).json({ error: "Bad request" });
  console.error(error);
  res.status(500).json({ error: "Something went wrong" });
};
