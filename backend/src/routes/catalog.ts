import { Router } from "express";
import { z } from "zod";
import type { Container } from "../container";
import type { FormVariant } from "../domain/form-schema";
import { LANGUAGES, LANGUAGE_INFO } from "../domain/languages";
import { AppError } from "../lib/errors";

const lang = z.enum(LANGUAGES);

/** What the browser needs of a variant. The extraction prompts stay on the server. */
function toPublic(variant: FormVariant) {
  return {
    formId: variant.formId,
    language: variant.language,
    title: variant.title,
    sector: variant.sector,
    about: variant.about,
    department: variant.department,
    formNo: variant.formNo,
    notice: variant.notice,
    documents: variant.documents,
    html: variant.html,
    fields: variant.fields.map((field) => ({
      id: field.id,
      htmlId: field.htmlId,
      type: field.type,
      section: field.section ?? null,
      label: field.label,
      help: field.help ?? null,
      options: field.options ?? null,
      sensitive: field.sensitive,
      mask: field.mask,
    })),
  };
}

export function catalogRoutes({ forms, conversation, sheetCss, speech }: Container): Router {
  const router = Router();

  router.get("/health", (_req, res) => {
    res.json({
      data: {
        status: "ok",
        capabilities: conversation.capabilities,
        speech: { stt: speech.sttAvailable, tts: speech.ttsAvailable },
        forms: forms.list().length,
        uptimeSeconds: Math.round(process.uptime()),
      },
    });
  });

  router.get("/languages", (_req, res) => {
    res.json({ data: LANGUAGES.map((code) => LANGUAGE_INFO[code]).map(({ code, name, english }) => ({ code, name, english })) });
  });

  /** With userLang and formLang: only the forms that exist in both. */
  router.get("/forms", (req, res) => {
    const query = z.object({ userLang: lang.optional(), formLang: lang.optional() }).parse(req.query);
    const list =
      query.userLang && query.formLang
        ? conversation.availableForms(query.userLang, query.formLang)
        : forms.list();
    res.json({ data: list });
  });

  router.get("/forms/styles.css", (_req, res) => {
    res.type("css").set("Cache-Control", "public, max-age=300").send(sheetCss);
  });

  router.get("/forms/:formId/:lang", (req, res) => {
    const params = z.object({ formId: z.string().min(1), lang }).parse(req.params);
    const variant = forms.find(params.formId, params.lang);
    if (!variant) throw AppError.notFound("form_not_found", "That form is not available in that language.");
    res.json({ data: toPublic(variant) });
  });

  return router;
}
