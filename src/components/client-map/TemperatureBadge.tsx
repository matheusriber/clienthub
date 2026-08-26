import {
  CUSTOMER_TEMPERATURE_CONFIG,
  UNCLASSIFIED_TEMPERATURE,
  type CustomerTemperature,
} from "@/domain/customerTemperature";

export function TemperatureBadge({
  temperature,
  compact = false,
}: {
  temperature: CustomerTemperature | null | undefined;
  compact?: boolean;
}) {
  const definition = temperature
    ? CUSTOMER_TEMPERATURE_CONFIG[temperature]
    : UNCLASSIFIED_TEMPERATURE;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-semibold ${
        compact ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-1 text-xs"
      }`}
      style={{ color: definition.color, background: definition.background }}
      aria-label={`Temperatura: ${definition.label}`}
    >
      <span aria-hidden="true">{definition.symbol}</span>
      {definition.label}
    </span>
  );
}
