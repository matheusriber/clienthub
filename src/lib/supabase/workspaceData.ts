import type { Client, ImplantationCard, NpsResponse, Ticket, WorkspaceDataSlice } from "@/data/seedData";
import { emptyWorkspaceSlice, normalizeClient } from "@/data/seedData";
import { supabase } from "@/lib/supabase/client";

type JsonRecord = { id: number };

async function loadEntityRows<T extends JsonRecord>(
  table: "workspace_clients" | "workspace_tickets" | "workspace_nps" | "workspace_implantation_cards",
  workspaceId: string,
  normalize?: (value: T) => T
): Promise<T[]> {
  const { data, error } = await supabase
    .from(table)
    .select("data")
    .eq("workspace_id", workspaceId);

  if (error) throw error;

  return (data ?? [])
    .map((row) => row.data as T)
    .filter((item) => item && typeof item.id === "number")
    .map((item) => (normalize ? normalize(item as T) : item));
}

export async function loadWorkspaceSlice(workspaceId: string): Promise<WorkspaceDataSlice> {
  const [clients, tickets, nps, implantationCards] = await Promise.all([
    loadEntityRows<Client>("workspace_clients", workspaceId, normalizeClient),
    loadEntityRows<Ticket>("workspace_tickets", workspaceId),
    loadEntityRows<NpsResponse>("workspace_nps", workspaceId),
    loadEntityRows<ImplantationCard>("workspace_implantation_cards", workspaceId),
  ]);

  return {
    clients,
    tickets: tickets.map((ticket) => ({
      ...ticket,
      checklist: ticket.checklist ?? [],
      order: typeof ticket.order === "number" ? ticket.order : 0,
    })),
    nps,
    implantationCards: implantationCards.map((card) => ({
      ...card,
      checklist: card.checklist ?? [],
    })),
  };
}

async function syncEntityTable<T extends JsonRecord>(
  table: "workspace_clients" | "workspace_tickets" | "workspace_nps" | "workspace_implantation_cards",
  workspaceId: string,
  items: T[]
): Promise<void> {
  const { data: rows, error: loadError } = await supabase
    .from(table)
    .select("id, data")
    .eq("workspace_id", workspaceId);

  if (loadError) throw loadError;

  const existing = rows ?? [];
  const rowIdByEntityId = new Map<number, string>();
  for (const row of existing) {
    const entity = row.data as T;
    if (entity && typeof entity.id === "number") {
      rowIdByEntityId.set(entity.id, row.id);
    }
  }

  const incomingIds = new Set(items.map((item) => item.id));
  const deleteIds = existing
    .filter((row) => {
      const entity = row.data as T;
      return !entity || typeof entity.id !== "number" || !incomingIds.has(entity.id);
    })
    .map((row) => row.id);

  if (deleteIds.length > 0) {
    const { error: deleteError } = await supabase.from(table).delete().in("id", deleteIds);
    if (deleteError) throw deleteError;
  }

  for (const item of items) {
    const rowId = rowIdByEntityId.get(item.id);
    if (rowId) {
      const { error: updateError } = await supabase
        .from(table)
        .update({ data: item as unknown as Record<string, unknown> })
        .eq("id", rowId);
      if (updateError) throw updateError;
    } else {
      const { error: insertError } = await supabase.from(table).insert({
        workspace_id: workspaceId,
        data: item as unknown as Record<string, unknown>,
      });
      if (insertError) throw insertError;
    }
  }
}

export async function persistWorkspaceSlice(
  workspaceId: string,
  slice: WorkspaceDataSlice
): Promise<void> {
  const normalized: WorkspaceDataSlice = {
    ...emptyWorkspaceSlice(),
    ...slice,
    clients: slice.clients.map((client) => normalizeClient(client)),
    tickets: slice.tickets ?? [],
    nps: slice.nps ?? [],
    implantationCards: slice.implantationCards ?? [],
  };

  await Promise.all([
    syncEntityTable("workspace_clients", workspaceId, normalized.clients),
    syncEntityTable("workspace_tickets", workspaceId, normalized.tickets),
    syncEntityTable("workspace_nps", workspaceId, normalized.nps),
    syncEntityTable("workspace_implantation_cards", workspaceId, normalized.implantationCards),
  ]);
}
