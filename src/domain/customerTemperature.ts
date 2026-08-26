export const CUSTOMER_TEMPERATURES = [
  "VERY_COLD",
  "COLD",
  "WARM",
  "HOT",
  "VERY_HOT",
] as const;

export type CustomerTemperature = (typeof CUSTOMER_TEMPERATURES)[number];

export interface CustomerTemperatureDefinition {
  id: CustomerTemperature;
  label: string;
  shortLabel: string;
  symbol: string;
  order: number;
  heatWeight: number;
  color: string;
  background: string;
}

export const CUSTOMER_TEMPERATURE_CONFIG: Record<CustomerTemperature, CustomerTemperatureDefinition> = {
  VERY_COLD: {
    id: "VERY_COLD",
    label: "Muito Frio",
    shortLabel: "Muito Frios",
    symbol: "❄",
    order: 1,
    heatWeight: 1,
    color: "hsl(var(--temperature-very-cold))",
    background: "hsl(var(--temperature-very-cold) / 0.15)",
  },
  COLD: {
    id: "COLD",
    label: "Frio",
    shortLabel: "Frios",
    symbol: "◇",
    order: 2,
    heatWeight: 2,
    color: "hsl(var(--temperature-cold))",
    background: "hsl(var(--temperature-cold) / 0.15)",
  },
  WARM: {
    id: "WARM",
    label: "Morno",
    shortLabel: "Mornos",
    symbol: "◐",
    order: 3,
    heatWeight: 3,
    color: "hsl(var(--temperature-warm))",
    background: "hsl(var(--temperature-warm) / 0.15)",
  },
  HOT: {
    id: "HOT",
    label: "Quente",
    shortLabel: "Quentes",
    symbol: "▲",
    order: 4,
    heatWeight: 4,
    color: "hsl(var(--temperature-hot))",
    background: "hsl(var(--temperature-hot) / 0.15)",
  },
  VERY_HOT: {
    id: "VERY_HOT",
    label: "Muito Quente",
    shortLabel: "Muito Quentes",
    symbol: "◆",
    order: 5,
    heatWeight: 5,
    color: "hsl(var(--temperature-very-hot))",
    background: "hsl(var(--temperature-very-hot) / 0.15)",
  },
};

export const UNCLASSIFIED_TEMPERATURE = {
  label: "Sem classificação",
  shortLabel: "Sem temperatura",
  symbol: "○",
  color: "hsl(var(--muted-foreground))",
  background: "hsl(var(--muted-foreground) / 0.12)",
} as const;

export function isCustomerTemperature(value: unknown): value is CustomerTemperature {
  return typeof value === "string" && CUSTOMER_TEMPERATURES.includes(value as CustomerTemperature);
}

export function temperatureLabel(value: CustomerTemperature | null | undefined): string {
  return value ? CUSTOMER_TEMPERATURE_CONFIG[value].label : UNCLASSIFIED_TEMPERATURE.label;
}
