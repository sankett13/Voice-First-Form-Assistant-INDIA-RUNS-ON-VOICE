/**
 * The identity documents a form can be filled from. A form lists the ones it takes, the
 * recommended one first; a form that lists none takes an Aadhaar card.
 */
export const DOCUMENT_TYPES = ["aadhaar", "pan", "driving_licence", "voter_id", "passport"] as const;
export type DocumentType = (typeof DOCUMENT_TYPES)[number];

export const DEFAULT_DOCUMENTS: DocumentType[] = ["aadhaar"];

/** What the model is told each one is. */
export const DOCUMENT_DESCRIPTIONS: Record<DocumentType, string> = {
  aadhaar: "aadhaar: Indian Aadhaar card. The address is on the back; use an S/O, D/O or W/O line only for the father's or husband's name.",
  pan: "pan: Indian PAN card. It prints the father's name.",
  driving_licence: "driving_licence: Indian driving licence. S/O, D/O or W/O names the father or husband.",
  voter_id: "voter_id: Indian voter ID card (EPIC).",
  passport: "passport: Indian passport. The address and parents' names are on the last page.",
};
