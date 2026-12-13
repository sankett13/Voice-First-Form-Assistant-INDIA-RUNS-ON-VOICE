/** Small line icons. They inherit the text colour, and are hidden from screen readers. */
import type { SVGProps } from "react";

function Icon({ children, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="1.25em"
      height="1.25em"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  );
}

export const MicIcon = (props: SVGProps<SVGSVGElement>) => (
  <Icon {...props}>
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
  </Icon>
);

export const StopIcon = (props: SVGProps<SVGSVGElement>) => (
  <Icon {...props}>
    <rect x="6" y="6" width="12" height="12" rx="1.5" fill="currentColor" />
  </Icon>
);

export const PauseIcon = (props: SVGProps<SVGSVGElement>) => (
  <Icon {...props}>
    <path d="M8.5 5v14M15.5 5v14" strokeWidth="3.5" />
  </Icon>
);

export const PlayIcon = (props: SVGProps<SVGSVGElement>) => (
  <Icon {...props}>
    <path d="M7.5 5.5v13L18.5 12 7.5 5.5Z" fill="currentColor" />
  </Icon>
);

export const SpeakerIcon = (props: SVGProps<SVGSVGElement>) => (
  <Icon {...props}>
    <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4Z" />
    <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" />
  </Icon>
);

export const ReplayIcon = (props: SVGProps<SVGSVGElement>) => (
  <Icon {...props}>
    <path d="M4 12a8 8 0 1 0 2.6-5.9M4 4v4.5h4.5" />
  </Icon>
);

export const AlertIcon = (props: SVGProps<SVGSVGElement>) => (
  <Icon {...props}>
    <path d="M12 3 2.5 20h19L12 3ZM12 10v4.5M12 17.5v.01" />
  </Icon>
);

export const CheckIcon = (props: SVGProps<SVGSVGElement>) => (
  <Icon {...props}>
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </Icon>
);

export const SpinnerIcon = (props: SVGProps<SVGSVGElement>) => (
  <Icon className="spin" {...props}>
    <path d="M12 3a9 9 0 1 0 9 9" />
  </Icon>
);

export const PrintIcon = (props: SVGProps<SVGSVGElement>) => (
  <Icon {...props}>
    <path d="M7 9V3.5h10V9M7 17H4.5v-6.5h15V17H17M7 14h10v6.5H7V14Z" />
  </Icon>
);

/** The wordmark: a speech bubble holding the lines of a form. */
export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    <svg viewBox="0 0 36 36" width={size} height={size} aria-hidden="true">
      <rect width="36" height="36" rx="8" fill="#17315c" />
      <path d="M8 9.5h20a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H18l-5.5 4v-4H8a2 2 0 0 1-2-2v-10a2 2 0 0 1 2-2Z" fill="#fffdf7" />
      <path d="M11 14.5h14M11 18.5h9" stroke="#d9801a" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
