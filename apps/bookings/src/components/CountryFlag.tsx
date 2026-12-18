import type { JSX } from 'react';
import { COUNTRY_FLAGS } from '@/components/flags';

interface CountryFlagProps {
  isoCountry?: string;
  className?: string;
}

export function CountryFlag({
  isoCountry,
  className = 'h-3.5 w-5',
}: CountryFlagProps): JSX.Element | null {
  if (!isoCountry) {
    return null;
  }
  const Flag = COUNTRY_FLAGS[isoCountry.toUpperCase()];
  if (!Flag) {
    return null;
  }
  return (
    <Flag
      aria-label={isoCountry.toUpperCase()}
      className={`inline-block shrink-0 rounded-sm align-middle shadow-sm ${className}`}
    />
  );
}
