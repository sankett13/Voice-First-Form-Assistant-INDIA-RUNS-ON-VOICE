/**
 * The shape of a form variant file: forms/<formId>/<lang>.json.
 * A form is data. One file per form per language holds everything the product needs:
 * display metadata, the printed form as HTML, and for every fillable place the question
 * to ask, what a good answer looks like and how to extract it.
 */
import { z } from "zod";
import { DEFAULT_DOCUMENTS, DOCUMENT_TYPES } from "./documents";
import { LANGUAGES } from "./languages";

const text = z.string().min(1);

export const FIELD_TYPES = [
  "person_name",
  "text",
  "address",
  "date",
  "mobile",
  "aadhaar",
  "pin",
  "amount",
  "choice",
  "free_text",
] as const;
export type FieldType = (typeof FIELD_TYPES)[number];

/** How the answer becomes the form's language value. */
export const CONVERSIONS = ["none", "transliterate", "normalize", "map", "translate"] as const;

export const fieldSchema = z
  .object({
    id: text,
    /** The id of the element in `html` that receives the answer. */
    htmlId: text,
    type: z.enum(FIELD_TYPES),
    section: text.optional(),
    /** Printed on the form, in this variant's language. */
    label: text,
    /** The conversational question, in this variant's language. Not a read-out of the label. */
    question: text,
    /** Optional hint that can be spoken or shown if the person is unsure what to say. */
    help: text.optional(),
    /** For the model: what a correct answer contains, in plain words. */
    expectedAnswer: text,
    extraction: z.object({
      /** Prompt instructions for reading this answer. */
      instructions: text,
      examples: z.array(z.object({ said: text, value: text })).default([]),
      edgeCases: z.array(text).default([]),
    }),
    convert: z.enum(CONVERSIONS),
    /** Choice fields: the options, labelled in this variant's language. */
    options: z.array(z.object({ id: text, label: text })).min(2).optional(),
    required: z.boolean().default(true),
    /** Sensitive values (Aadhaar...) are never logged. */
    sensitive: z.boolean().default(false),
    /** Show only the last four digits on the form. */
    mask: z.boolean().default(false),
    /** Fields sharing a value are asked together, in one question (for example name parts). */
    askGroup: text.optional(),
    /** Fields that the answer to this one may also fill. Any left unfilled are still asked. */
    alsoFills: z.array(text).optional(),
    /** Printed on an identity document, so it can be read from a photo of one. */
    fromCard: z.boolean().optional(),
  })
  .refine((field) => field.type !== "choice" || !!field.options, { message: "A choice field needs options" });

export type FieldDefinition = z.infer<typeof fieldSchema>;

export const formVariantSchema = z
  .object({
    formId: text,
    language: z.enum(LANGUAGES),
    title: text,
    /** Shown beside the form in the picker. */
    sector: text,
    about: text,
    /** Words a person might say to pick this form. */
    keywords: z.array(text).default([]),
    department: text,
    authority: text,
    formNo: text,
    /** Printed so a demo layout is never mistaken for an official form. */
    notice: text,
    /** Documents this form can be filled from, the recommended one first. */
    documents: z.array(z.enum(DOCUMENT_TYPES)).min(1).default(DEFAULT_DOCUMENTS),
    /** The printed form. Every fillable place is an element whose id is a field's htmlId. */
    html: text,
    fields: z.array(fieldSchema).min(1),
  })
  .superRefine((form, ctx) => {
    const ids = new Set<string>();
    for (const field of form.fields) {
      if (ids.has(field.id)) ctx.addIssue({ code: "custom", message: `Duplicate field id ${field.id}` });
      ids.add(field.id);
      if (!form.html.includes(`id="${field.htmlId}"`)) {
        ctx.addIssue({ code: "custom", message: `html has no element with id "${field.htmlId}" (field ${field.id})` });
      }
    }
  });

export type FormVariant = z.infer<typeof formVariantSchema>;
