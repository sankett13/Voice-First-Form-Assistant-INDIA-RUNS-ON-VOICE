/** The shape of a form file. A form is data: screens and flow never name a field. */
import { z } from "zod";

const text = z.string().min(1);
/** The same words in each language the demo supports. */
const words = z.object({ hi: text, en: text, gu: text });

const baseField = {
  id: text,
  /** Printed on the form, in the form's language, and on the translation. */
  label: words,
  /** A conversational question. Each language has recorded audio under public/audio. */
  question: words,
};

const fieldSchema = z.discriminatedUnion("type", [
  z.object({ ...baseField, type: z.literal("text") }),
  z.object({ ...baseField, type: z.literal("amount") }),
  z.object({ ...baseField, type: z.literal("mobile") }),
  z.object({
    ...baseField,
    type: z.literal("choice"),
    options: z.array(z.object({ id: text, label: words })).min(2),
  }),
]);

export const formSchema = z
  .object({
    formId: text,
    /** The language the form itself is written in. The user's language may differ. */
    language: z.enum(["hi", "en", "gu"]),
    title: words,
    /** Printed on the output so a demo layout is never mistaken for an official one. */
    notice: words,
    fields: z.array(fieldSchema).min(1),
  })
  .refine((form) => new Set(form.fields.map((f) => f.id)).size === form.fields.length, {
    message: "Field ids must be unique",
  });

export type FormDefinition = z.infer<typeof formSchema>;
export type FieldDefinition = FormDefinition["fields"][number];
