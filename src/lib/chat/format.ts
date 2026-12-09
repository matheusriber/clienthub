/** "agora", "12m", "3h 05m", "2d 4h" */
export function formatDuration(ms: number): string {
  const totalMinutes = Math.max(0, Math.floor(ms / 60000));
  if (totalMinutes < 1) return "agora";
  if (totalMinutes < 60) return `${totalMinutes}m`;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours < 24) return `${hours}h ${String(minutes).padStart(2, "0")}m`;
  const days = Math.floor(hours / 24);
  return `${days}d ${hours % 24}h`;
}

export type SlaTone = "ok" | "warn" | "late";

/** Cor do tempo de chamado aberto: <30min ok, <2h atenção, depois atrasado. */
export function slaTone(ms: number): SlaTone {
  const minutes = ms / 60000;
  if (minutes < 30) return "ok";
  if (minutes < 120) return "warn";
  return "late";
}

export const SLA_TEXT_CLASS: Record<SlaTone, string> = {
  ok: "text-emerald-400",
  warn: "text-amber-400",
  late: "text-red-400",
};

export const TAG_COLORS = [
  "#ef4444",
  "#f59e0b",
  "#10b981",
  "#3b82f6",
  "#8b5cf6",
  "#ec4899",
  "#14b8a6",
  "#64748b",
];

export const OUTCOME_LABEL: Record<string, string> = {
  completed: "Concluído",
  pending: "Pendente",
  cancelled: "Cancelado",
};

export const STATUS_LABEL: Record<string, string> = {
  open: "Aberto",
  pending: "Pendente",
  resolved: "Encerrado",
};
