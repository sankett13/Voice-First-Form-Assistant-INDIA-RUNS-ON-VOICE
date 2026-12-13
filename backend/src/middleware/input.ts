import type { Request } from "express";
import { AppError } from "../lib/errors";
import multer from "multer";
import { z } from "zod";
import type { TurnInput } from "../services/conversation-service";

const MAX_AUDIO_BYTES = 8 * 1024 * 1024;

/** Recordings arrive as multipart field "audio". They are held in memory, never saved. */
export const uploadAudio = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_AUDIO_BYTES, files: 1 },
}).single("audio");

const MAX_CARD_BYTES = 6 * 1024 * 1024;

/** Card photos arrive as multipart field "card" (front, and back if wanted). Held in memory, never saved. */
export const uploadCard = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_CARD_BYTES, files: 2 },
}).array("card", 2);

/** The type is taken from the file's first bytes, not from what the browser claims. */
function imageType(data: Buffer): string | null {
  if (data.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return "image/jpeg";
  if (data.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))) return "image/png";
  if (data.toString("latin1", 0, 4) === "RIFF" && data.toString("latin1", 8, 12) === "WEBP") return "image/webp";
  return null;
}

export function cardImages(req: Request): { buffer: Buffer; mimeType: string }[] {
  const files = (req.files ?? []) as Express.Multer.File[];
  const images = files.flatMap((file) => {
    const mimeType = imageType(file.buffer);
    return mimeType ? [{ buffer: file.buffer, mimeType }] : [];
  });
  if (!images.length || images.length !== files.length) throw AppError.badRequest("not_an_image", "Send a JPG, PNG or WEBP photo of the card.");
  return images;
}

/** Typed text or a recording, whichever the request carries. */
export function turnInput(req: Request): TurnInput {
  const body = (req.body ?? {}) as Record<string, unknown>;
  if (req.file) {
    return { audio: { buffer: req.file.buffer, mimeType: req.file.mimetype || "audio/webm", filename: req.file.originalname } };
  }
  return typeof body.text === "string" ? { text: body.text } : {};
}

export const sessionParams = z.object({ id: z.uuid() });
