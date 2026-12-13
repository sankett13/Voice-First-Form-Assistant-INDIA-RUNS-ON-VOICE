import { sessionService } from "@/lib/api/services/session.service";

/**
 * Prints the filled form. The backend builds a standalone page (the form in its own language
 * with every answer in place); it is loaded into a hidden frame so the browser's print
 * dialog, which also saves PDFs, shows exactly that page and nothing else.
 */
export async function printDocument(sessionId: string): Promise<void> {
  const html = await sessionService.document(sessionId, "form");
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
  frame.srcdoc = html;
  frame.onload = () => {
    frame.contentWindow?.focus();
    frame.contentWindow?.print();
    // Give the print dialog time before the frame goes away.
    setTimeout(() => frame.remove(), 60_000);
  };
  document.body.append(frame);
}
