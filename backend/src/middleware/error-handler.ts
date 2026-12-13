import type { ErrorRequestHandler, RequestHandler } from "express";
import multer from "multer";
import { ZodError } from "zod";
import { AppError } from "../lib/errors";
import { logger } from "../lib/logger";

export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(AppError.notFound("route_not_found", `No route for ${req.method} ${req.path}`));
};

/** Every error leaves as { error: { code, message } }. Details of unexpected failures are logged, not sent. */
export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof AppError) {
    res.status(error.status).json({ error: { code: error.code, message: error.message } });
    return;
  }
  if (error instanceof ZodError) {
    res.status(400).json({
      error: { code: "validation_error", message: error.issues.map((issue) => `${issue.path.join(".") || "body"}: ${issue.message}`).join("; ") },
    });
    return;
  }
  if (error instanceof multer.MulterError && error.field === "card") {
    res.status(error.code === "LIMIT_FILE_SIZE" ? 413 : 400).json({ error: { code: "upload_error", message: "Send one or two card photos, each under 6 MB." } });
    return;
  }
  if (error instanceof multer.MulterError) {
    const tooBig = error.code === "LIMIT_FILE_SIZE";
    res.status(tooBig ? 413 : 400).json({ error: { code: tooBig ? "audio_too_large" : "upload_error", message: tooBig ? "That recording is too long." : "The upload failed." } });
    return;
  }
  if (error instanceof SyntaxError && "body" in error) {
    res.status(400).json({ error: { code: "invalid_json", message: "The request body is not valid JSON." } });
    return;
  }
  logger.error("Unhandled error", { message: error instanceof Error ? error.message : String(error) });
  res.status(500).json({ error: { code: "internal_error", message: "Something went wrong on the server." } });
};
