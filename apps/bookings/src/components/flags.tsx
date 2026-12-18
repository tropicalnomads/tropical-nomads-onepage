import type { JSX, SVGProps } from 'react';

export function GbFlag(props: SVGProps<SVGSVGElement>): JSX.Element {
  return (
    <svg viewBox="0 0 60 40" xmlns="http://www.w3.org/2000/svg" {...props}>
      <clipPath id="gb-clip">
        <rect width="60" height="40" rx="4" />
      </clipPath>
      <g clipPath="url(#gb-clip)">
        <rect width="60" height="40" fill="#012169" />
        <polygon points="0,0 7,0 60,32 60,40 53,40 0,8" fill="#FFF" />
        <polygon points="60,0 53,0 0,32 0,40 7,40 60,8" fill="#FFF" />
        <polygon points="0,0 3.5,0 60,34 60,40 56.5,40 0,6" fill="#C8102E" />
        <polygon points="60,0 56.5,0 0,34 0,40 3.5,40 60,6" fill="#C8102E" />
        <rect x="24" width="12" height="40" fill="#FFF" />
        <rect y="14" width="60" height="12" fill="#FFF" />
        <rect x="26" width="8" height="40" fill="#C8102E" />
        <rect y="16" width="60" height="8" fill="#C8102E" />
      </g>
    </svg>
  );
}

export function BrFlag(props: SVGProps<SVGSVGElement>): JSX.Element {
  return (
    <svg viewBox="0 0 60 40" xmlns="http://www.w3.org/2000/svg" {...props}>
      <rect width="60" height="40" rx="4" fill="#009739" />
      <polygon points="30,6 52,20 30,34 8,20" fill="#FEDD00" />
      <circle cx="30" cy="20" r="8.5" fill="#012169" />
      <path d="M21.5 20.2c2.8-2 6-3 8.5-3 3 0 5.8.8 8.8 2.7" stroke="#FFF" strokeWidth="1.5" fill="none" />
    </svg>
  );
}

export function MxFlag(props: SVGProps<SVGSVGElement>): JSX.Element {
  return (
    <svg viewBox="0 0 60 40" xmlns="http://www.w3.org/2000/svg" {...props}>
      <clipPath id="mx-clip">
        <rect width="60" height="40" rx="4" />
      </clipPath>
      <g clipPath="url(#mx-clip)">
        <rect width="20" height="40" fill="#006847" />
        <rect x="20" width="20" height="40" fill="#FFFFFF" />
        <rect x="40" width="20" height="40" fill="#CE1126" />
        <circle cx="30" cy="20" r="5.6" fill="none" stroke="#006847" strokeWidth="1.2" />
        <rect x="29.25" y="18.2" width="1.5" height="5.4" rx="0.6" fill="#006847" />
        <rect x="27.3" y="19.6" width="1.35" height="2.6" rx="0.6" fill="#006847" />
        <rect x="31.35" y="19.9" width="1.35" height="2.3" rx="0.6" fill="#006847" />
        <ellipse cx="30.1" cy="16.7" rx="2.5" ry="1.25" fill="#5C3317" />
        <circle cx="32" cy="16.35" r="0.75" fill="#5C3317" />
      </g>
    </svg>
  );
}

export function PtFlag(props: SVGProps<SVGSVGElement>): JSX.Element {
  return (
    <svg viewBox="0 0 60 40" xmlns="http://www.w3.org/2000/svg" {...props}>
      <clipPath id="pt-clip">
        <rect width="60" height="40" rx="4" />
      </clipPath>
      <g clipPath="url(#pt-clip)">
        <rect width="60" height="40" fill="#EF3340" />
        <rect width="24" height="40" fill="#006600" />
        <circle cx="24" cy="20" r="7.5" fill="#FFD700" />
        <circle cx="24" cy="20" r="5.2" fill="#FFF" />
        <circle cx="24" cy="20" r="3.2" fill="#003399" />
      </g>
    </svg>
  );
}

export function NlFlag(props: SVGProps<SVGSVGElement>): JSX.Element {
  return (
    <svg viewBox="0 0 60 40" xmlns="http://www.w3.org/2000/svg" {...props}>
      <clipPath id="nl-clip">
        <rect width="60" height="40" rx="4" />
      </clipPath>
      <g clipPath="url(#nl-clip)">
        <rect width="60" height="13.34" fill="#AE1C28" />
        <rect y="13.34" width="60" height="13.33" fill="#FFFFFF" />
        <rect y="26.67" width="60" height="13.33" fill="#21468B" />
      </g>
    </svg>
  );
}

export const COUNTRY_FLAGS: Record<string, (props: SVGProps<SVGSVGElement>) => JSX.Element> = {
  BR: BrFlag,
  GB: GbFlag,
  MX: MxFlag,
  NL: NlFlag,
  PT: PtFlag,
};
