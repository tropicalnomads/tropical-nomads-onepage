export const eventParts = ['dashboard', 'details', 'lineup', 'offers', 'sales', 'lists', 'door', 'costs', 'balances', 'tasks', 'logistics'] as const;
export type EventPart = (typeof eventParts)[number];

export function eventPart(value: string | undefined): EventPart {
  return eventParts.find((item) => item === value) ?? 'dashboard';
}
