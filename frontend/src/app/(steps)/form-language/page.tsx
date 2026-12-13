import type { Metadata } from "next";
import { PageTransition } from "@/components/page-transition";
import { FormLanguagePage } from "@/features/form-language/form-language-page";

export const metadata: Metadata = { title: "Form language · FormSaathi" };

export default function Page() {
  return (
    <PageTransition>
      <FormLanguagePage />
    </PageTransition>
  );
}
