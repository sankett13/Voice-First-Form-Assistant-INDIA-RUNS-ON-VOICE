import type { Metadata } from "next";
import { PageTransition } from "@/components/page-transition";
import { FormsPage } from "@/features/forms/forms-page";

export const metadata: Metadata = { title: "Choose a form · FormSaathi" };

export default function Page() {
  return (
    <PageTransition>
      <FormsPage />
    </PageTransition>
  );
}
