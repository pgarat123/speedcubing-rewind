import type { SVGProps } from 'react';

/** Icônes en trait, reprises des maquettes. Décoratives par défaut. */
function Svg({ children, size = 18, strokeWidth = 2.2, ...rest }: SVGProps<SVGSVGElement> & { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      {children}
    </svg>
  );
}

type P = SVGProps<SVGSVGElement> & { size?: number };

export const ArrowRight = (p: P) => <Svg strokeWidth={2.4} {...p}><path d="M5 12h14M13 6l6 6-6 6" /></Svg>;
export const ChevronLeft = (p: P) => <Svg size={20} {...p}><path d="M15 6l-6 6 6 6" /></Svg>;
export const ChevronRight = (p: P) => <Svg size={16} {...p}><path d="M9 6l6 6-6 6" /></Svg>;
export const ChevronDown = (p: P) => <Svg size={14} strokeWidth={2.6} {...p}><path d="M6 9l6 6 6-6" /></Svg>;
export const Info = (p: P) => <Svg strokeWidth={2} {...p}><circle cx="12" cy="12" r="9" /><path d="M12 11v5" /><path d="M12 7.5v.01" strokeWidth={2.8} /></Svg>;
export const Close = (p: P) => <Svg {...p}><path d="M6 6l12 12M18 6L6 18" /></Svg>;
export const Check = (p: P) => <Svg size={16} strokeWidth={2.6} {...p}><path d="M5 12l5 5 9-10" /></Svg>;
export const Lock = (p: P) => <Svg size={14} strokeWidth={2} {...p}><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></Svg>;
export const Upload = (p: P) => <Svg size={24} {...p}><path d="M12 16V4M7 9l5-5 5 5M5 20h14" /></Svg>;
export const Share = (p: P) => <Svg strokeWidth={2} {...p}><path d="M12 3v12M7 8l5-5 5 5M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5" /></Svg>;
export const Download = (p: P) => <Svg strokeWidth={2} {...p}><path d="M12 3v12M7 10l5 5 5-5M5 21h14" /></Svg>;
export const Replay = (p: P) => <Svg strokeWidth={2} {...p}><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /></Svg>;
export const LinkIcon = (p: P) => <Svg strokeWidth={2} {...p}><path d="M10 14a4.5 4.5 0 0 0 6.4 0l3.2-3.2a4.5 4.5 0 0 0-6.4-6.4L12 5.6" /><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3.2 3.2a4.5 4.5 0 0 0 6.4 6.4L12 18.4" /></Svg>;
