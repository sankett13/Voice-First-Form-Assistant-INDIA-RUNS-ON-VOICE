import { Router } from "express";
import { z } from "zod";
import { LANGUAGES } from "../domain/languages";
import { AppError } from "../lib/errors";
import { asyncHandler } from "../lib/async-handler";
import { cardImages, sessionParams, turnInput, uploadAudio, uploadCard } from "../middleware/input";
import type { Container } from "../container";
import { documentHtml, type Pane } from "../services/document-service";

const lang = z.enum(LANGUAGES);
const decision = z.object({ decision: z.enum(["yes", "no"]).optional() });
const paneQuery = z.object({ pane: z.enum(["user", "form"]).default("form") });

/**
 * The conversation, step by step. Each POST takes typed text or a recording (multipart field
 * "audio"), or the equivalent button choice, and returns the new state plus what to say next.
 */
export function sessionRoutes({ conversation, forms, sessions, sheetCss }: Container): Router {
  const router = Router();
  const id = (req: { params: unknown }) => sessionParams.parse(req.params).id;

  router.post("/", (_req, res) => {
    res.status(201).json({ data: conversation.create() });
  });

  router.get("/:id", (req, res) => {
    res.json({ data: conversation.get(id(req)) });
  });

  router.delete("/:id", (req, res) => {
    conversation.delete(id(req));
    res.status(204).end();
  });

  // Step 1: language
  router.post("/:id/language/detect", uploadAudio, asyncHandler(async (req, res) => {
    res.json({ data: await conversation.detectLanguage(id(req), turnInput(req)) });
  }));

  router.post("/:id/language/confirm", uploadAudio, asyncHandler(async (req, res) => {
    const { decision: choice } = decision.parse(req.body ?? {});
    res.json({ data: await conversation.confirmLanguage(id(req), { ...turnInput(req), decision: choice }) });
  }));

  router.post("/:id/language", asyncHandler(async (req, res) => {
    const body = z.object({ lang }).parse(req.body);
    res.json({ data: await conversation.setLanguage(id(req), body.lang) });
  }));

  // Step 2: form language, then the form
  router.post("/:id/form-language", uploadAudio, asyncHandler(async (req, res) => {
    const body = z.object({ lang: lang.optional() }).parse(req.body ?? {});
    res.json({ data: await conversation.chooseFormLanguage(id(req), { ...turnInput(req), lang: body.lang }) });
  }));

  router.post("/:id/form", uploadAudio, asyncHandler(async (req, res) => {
    const body = z.object({ formId: z.string().min(1).optional() }).parse(req.body ?? {});
    res.json({ data: await conversation.selectForm(id(req), { ...turnInput(req), formId: body.formId }) });
  }));

  // Step 3: the questions
  router.post("/:id/answer", uploadAudio, asyncHandler(async (req, res) => {
    res.json({ data: await conversation.answer(id(req), turnInput(req)) });
  }));

  router.post("/:id/confirm", uploadAudio, asyncHandler(async (req, res) => {
    const { decision: choice } = decision.parse(req.body ?? {});
    res.json({ data: await conversation.confirm(id(req), { ...turnInput(req), decision: choice }) });
  }));

  router.post("/:id/card", uploadCard, asyncHandler(async (req, res) => {
    res.json({ data: await conversation.readCard(id(req), cardImages(req)) });
  }));

  router.post("/:id/skip", asyncHandler(async (req, res) => {
    res.json({ data: await conversation.skip(id(req)) });
  }));

  router.post("/:id/goto", asyncHandler(async (req, res) => {
    const body = z.object({ fieldId: z.string().min(1).optional(), previous: z.boolean().optional() }).parse(req.body ?? {});
    if (!body.fieldId && !body.previous) throw AppError.badRequest("validation_error", "Send a fieldId or previous: true.");
    res.json({ data: await conversation.goto(id(req), body) });
  }));

  // Change an earlier choice
  router.post("/:id/rewind", asyncHandler(async (req, res) => {
    const body = z.object({ step: z.enum(["language", "form_language", "form_select"]) }).parse(req.body);
    res.json({ data: await conversation.rewind(id(req), body.step) });
  }));

  // The filled form as a standalone printable page.
  router.get("/:id/document", (req, res) => {
    const session = sessions.require(id(req));
    const { pane } = paneQuery.parse(req.query) as { pane: Pane };
    const language = pane === "user" ? session.lang : session.formLang;
    const variant = session.formId && language ? forms.find(session.formId, language) : null;
    if (!variant) throw AppError.conflict("wrong_stage", "No form has been chosen yet.");
    res
      .type("html")
      .set("Cache-Control", "no-store")
      .send(documentHtml(variant, session.answers, pane, sheetCss));
  });

  return router;
}
