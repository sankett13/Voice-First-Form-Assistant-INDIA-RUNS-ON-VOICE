import { PageTransition } from "@/components/page-transition";
import { EntryPage } from "@/features/entry/entry-page";

export default function Home() {
  return (
    <PageTransition>
      <EntryPage />
    </PageTransition>
  );
}
