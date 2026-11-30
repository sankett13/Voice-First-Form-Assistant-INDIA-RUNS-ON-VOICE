/** The value shown in .env.example. Copying that file unchanged must not count as a key. */
const PLACEHOLDER = "your_groq_api_key_here";

/** Server only. Returns null when no real key is set. */
export function groqKey(): string | null {
  const key = process.env.GROQ_API_KEY?.trim();
  return key && key !== PLACEHOLDER ? key : null;
}
