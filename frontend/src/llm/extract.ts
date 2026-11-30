/** Asks the server to read one spoken answer. The result still has to be validated. */
import type { FieldDefinition } from "@/engine/form-schema";
import type { Extraction } from "@/engine/validate";
import type { Lang } from "@/i18n/languages";

export type ExtractFailure = "service-not-allowed" | "network";

export async function extractAnswer(request: {
  language: Lang;
  formLanguage: Lang;
  field: FieldDefinition;
  answer: string;
}): Promise<Extraction> {
  const { language, formLanguage, field, answer } = request;
  const response = await fetch("/api/extract", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      language,
      formLanguage,
      question: field.question[language],
      answer,
      field: {
        type: field.type,
        label: field.label[language],
        options:
          field.type === "choice"
            ? field.options.map((option) => ({ id: option.id, labels: [option.label.hi, option.label.en, option.label.gu] }))
            : undefined,
      },
    }),
  });
  if (response.status === 503) throw new Error("service-not-allowed" satisfies ExtractFailure);
  if (!response.ok) throw new Error("network" satisfies ExtractFailure);
  return (await response.json()) as Extraction;
}
