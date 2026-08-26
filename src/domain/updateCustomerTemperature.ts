import type { Client } from "@/data/seedData";
import {
  isCustomerTemperature,
  type CustomerTemperature,
} from "@/domain/customerTemperature";

export type TemperatureUpdateStatus = "ok" | "forbidden" | "not-found" | "invalid";

interface TemperatureActor {
  id: number;
  name: string;
}

interface UpdateCustomerTemperatureInput {
  clients: Client[];
  clientId: number;
  temperature: CustomerTemperature;
  note: string;
  actor: TemperatureActor | null;
  canMutate: boolean;
  changedAt: string;
  historyId: string;
}

export function updateCustomerTemperature({
  clients,
  clientId,
  temperature,
  note,
  actor,
  canMutate,
  changedAt,
  historyId,
}: UpdateCustomerTemperatureInput): {
  status: TemperatureUpdateStatus;
  clients: Client[];
} {
  if (!canMutate || !actor) return { status: "forbidden", clients };
  if (!Number.isInteger(clientId) || !isCustomerTemperature(temperature)) {
    return { status: "invalid", clients };
  }
  if (!clients.some((client) => client.id === clientId)) {
    return { status: "not-found", clients };
  }

  return {
    status: "ok",
    clients: clients.map((client) => {
      if (client.id !== clientId) return client;
      if (client.temperatura === temperature && !note) return client;
      return {
        ...client,
        temperatura: temperature,
        temperaturaAtualizadaEm: changedAt,
        temperaturaAtualizadaPor: actor.name,
        historicoTemperatura: [
          ...(client.historicoTemperatura ?? []),
          {
            id: historyId,
            previousTemperature: client.temperatura ?? null,
            temperature,
            note,
            changedById: actor.id,
            changedByName: actor.name,
            createdAt: changedAt,
          },
        ],
      };
    }),
  };
}
