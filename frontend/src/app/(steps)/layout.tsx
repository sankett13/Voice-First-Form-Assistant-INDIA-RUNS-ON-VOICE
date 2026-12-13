import type { ReactNode } from "react";
import { StepHeader } from "@/components/step-header";

/** The steps share one header and background, so moving between them only changes the page. */
export default function StepsLayout({ children }: { children: ReactNode }) {
  return (
    <div className="hero-wash flex min-h-dvh flex-col bg-canvas text-night">
      <StepHeader />
      {children}
    </div>
  );
}
