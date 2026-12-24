export const eventParts = ['dashboard', 'details', 'lineup', 'social', 'offers', 'sales', 'lists', 'door', 'costs', 'balances', 'tasks', 'logistics'] as const;
export type EventPart = (typeof eventParts)[number];

export function eventPart(value: string | undefined, promoted = false): EventPart {
  if (promoted) {
    return 'details';
  }
  return eventParts.find((item) => item === value) ?? 'dashboard';
}
