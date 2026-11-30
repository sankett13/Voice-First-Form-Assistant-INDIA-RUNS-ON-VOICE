/** Tells the page whether voice input is set up. It never returns the key itself. */
import { connection } from "next/server";
import { groqKey } from "@/server/groq-key";

export async function GET() {
  // Read the key when the request arrives, not while the app is being built.
  await connection();
  return Response.json({ voice: groqKey() !== null });
}
