import { formSchema, type FormDefinition } from "@/engine/form-schema";
import formA from "./form-a-hindi.json";
import formB from "./form-b-gujarati.json";
import formC from "./form-c-english.json";

/** To add a form, write its JSON file and list it here. A bad file fails the build. */
export const FORMS: FormDefinition[] = [formA, formB, formC].map((form) => formSchema.parse(form));
