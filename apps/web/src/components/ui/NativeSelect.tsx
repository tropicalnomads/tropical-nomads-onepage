import type { ComponentPropsWithRef } from 'react';

/** Use in forms that need native validation, reset, or select events. */
export function NativeSelect({ className, ...props }: ComponentPropsWithRef<'select'>) {
  return <select {...props} className={`tn-select tn-select-native ${className ?? ''}`} />;
}
