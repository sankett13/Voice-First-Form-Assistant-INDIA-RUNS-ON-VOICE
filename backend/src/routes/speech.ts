import { Router } from "express";
import { z } from "zod";
import type { Container } from "../container";
import { LANGUAGES } from "../domain/languages";
import { AppError } from "../lib/errors";
import { asyncHandler } from "../lib/async-handler";
import { uploadAudio } from "../middleware/input";

const lang = z.enum(LANGUAGES);

/**
 * Plain speech endpoints, for clients that want just transcription or just a voice.
 * The conversation routes use the same services internally.
 */
export function speechRoutes({ speech }: Container): Router {
  const router = Router();

  router.post("/transcribe", uploadAudio, asyncHandler(async (req, res) => {
    if (!req.file) throw AppError.badRequest("no_input", "Send a recording as the multipart field \"audio\".");
    const body = z.object({ lang: z.enum([...LANGUAGES, "unknown"]).default("unknown") }).parse(req.body ?? {});
    const result = await speech.transcribe({
      audio: req.file.buffer,
      mimeType: req.file.mimetype || "audio/webm",
      filename: req.file.originalname,
      language: body.lang,
    });
    res.json({ data: result });
  }));

  router.post("/synthesize", asyncHandler(async (req, res) => {
    const body = z.object({ text: z.string().min(1).max(500), lang }).parse(req.body);
    const item = await speech.dynamic(body.text, body.lang);
    if (!item.audio) throw AppError.unavailable("tts_unavailable", "Spoken audio is not available right now.");
    res.json({ data: item });
  }));

  return router;
}
