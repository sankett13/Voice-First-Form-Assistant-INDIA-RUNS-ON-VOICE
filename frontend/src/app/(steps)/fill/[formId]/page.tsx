import type { Metadata } from "next";
import { Suspense } from "react";
import { PageTransition } from "@/components/page-transition";
import { FillPage } from "@/features/fill/fill-page";

export const metadata: Metadata = { title: "Fill the form · FormSaathi" };

export default function Page() {
  // The page reads the form id from the URL on the client, which Next requires to sit in Suspense.
  return (
    <PageTransition>
      <Suspense fallback={null}>
        <FillPage />
      </Suspense>
    </PageTransition>
  );
}
