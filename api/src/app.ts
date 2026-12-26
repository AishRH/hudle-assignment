import { existsSync } from "node:fs";
import path from "node:path";
import cookieParser from "cookie-parser";
import express from "express";
import { adminRouter } from "./admin.js";
import { authRouter } from "./auth.js";
import { bookingsRouter } from "./bookings.js";
import { prisma } from "./db.js";
import { errorHandler, HttpError } from "./http.js";
import { venuesRouter } from "./venues.js";

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  // Render puts one proxy in front, which is where the visitor's address comes from
  app.set("trust proxy", 1);
  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    next();
  });
  app.use(express.json());
  app.use(cookieParser());

  app.get("/health", async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({ status: "ok" });
    } catch (error) {
      console.error(error);
      res.status(503).json({ status: "database unavailable" });
    }
  });

  app.use("/api/auth", authRouter);
  app.use("/api/venues", venuesRouter);
  app.use("/api/bookings", bookingsRouter);
  app.use("/api/admin", adminRouter);
  app.use("/api", () => {
    throw new HttpError(404, "Not found");
  });

  // In production the same server serves the React build
  const webDist = path.resolve(process.env.WEB_DIST ?? "../web/dist");
  if (existsSync(webDist)) {
    app.use(express.static(webDist));
    app.get("/{*path}", (_req, res) => res.sendFile(path.join(webDist, "index.html")));
  }

  app.use(errorHandler);
  return app;
}
