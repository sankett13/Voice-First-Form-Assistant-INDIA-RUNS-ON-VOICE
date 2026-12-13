import type { Metadata } from "next";
import { PageTransition } from "@/components/page-transition";
import { LanguagePage } from "@/features/language/language-page";

export const metadata: Metadata = { title: "Your language · FormSaathi" };

export default function Page() {
  return (
    <PageTransition>
      <LanguagePage />
    </PageTransition>
  );
}
