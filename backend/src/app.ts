import cors from "cors";
import express, { type Express } from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import type { Container } from "./container";
import { errorHandler, notFoundHandler } from "./middleware/error-handler";
import { catalogRoutes } from "./routes/catalog";
import { sessionRoutes } from "./routes/sessions";
import { speechRoutes } from "./routes/speech";

export function createApp(container: Container): Express {
  const { config } = container;
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", 1);

  // The frontend is another origin, so audio and the form stylesheet must be loadable from it.
  app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
  app.use(cors({ origin: config.corsOrigins, methods: ["GET", "POST", "DELETE"], maxAge: 600 }));
  app.use(express.json({ limit: "100kb" }));

  // Question audio saved the first time it was spoken. Fixed texts only; never user data.
  app.use("/audio", express.static(config.audioDir, { maxAge: "1h", fallthrough: false, index: false }));

  const general = rateLimit({ windowMs: 60_000, limit: 600, standardHeaders: "draft-7", legacyHeaders: false });
  // Routes that call paid services get a tighter limit.
  const heavy = rateLimit({ windowMs: 60_000, limit: 90, standardHeaders: "draft-7", legacyHeaders: false });

  app.use("/api", general, catalogRoutes(container));
  app.use("/api/sessions", heavy, sessionRoutes(container));
  app.use("/api/speech", heavy, speechRoutes(container));

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
