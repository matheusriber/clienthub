import type { Client } from "@/data/seedData";
import {
  CUSTOMER_TEMPERATURES,
  type CustomerTemperature,
} from "@/domain/customerTemperature";
import { isValidBrazilCoordinate } from "@/lib/brazilLocations";

export interface ClientMapFilters {
  search: string;
  temperature: CustomerTemperature | "UNCLASSIFIED" | "";
  state: string;
  city: string;
  csm: string;
  segment: string;
}

export interface ClientMapSummary {
  total: number;
  withoutLocation: number;
  unclassified: number;
  byTemperature: Record<CustomerTemperature, number>;
}

function normalizeSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR")
    .trim();
}

export function filterMapClients(clients: Client[], filters: ClientMapFilters): Client[] {
  const search = normalizeSearch(filters.search);
  return clients.filter((client) => {
    if (search) {
      const searchable = normalizeSearch(
        `${client.nome} ${client.cidade} ${client.estado} ${client.csm}`
      );
      if (!searchable.includes(search)) return false;
    }
    if (filters.temperature === "UNCLASSIFIED" && client.temperatura != null) return false;
    if (
      filters.temperature &&
      filters.temperature !== "UNCLASSIFIED" &&
      client.temperatura !== filters.temperature
    ) {
      return false;
    }
    if (filters.state && client.estado !== filters.state) return false;
    if (filters.city && client.cidade !== filters.city) return false;
    if (filters.csm && client.csm !== filters.csm) return false;
    if (filters.segment && client.segmento !== filters.segment) return false;
    return true;
  });
}

export function summarizeMapClients(clients: Client[]): ClientMapSummary {
  const byTemperature = Object.fromEntries(
    CUSTOMER_TEMPERATURES.map((temperature) => [temperature, 0])
  ) as Record<CustomerTemperature, number>;
  let withoutLocation = 0;
  let unclassified = 0;

  clients.forEach((client) => {
    if (!isValidBrazilCoordinate(client.latitude, client.longitude)) withoutLocation += 1;
    if (client.temperatura) byTemperature[client.temperatura] += 1;
    else unclassified += 1;
  });

  return { total: clients.length, withoutLocation, unclassified, byTemperature };
}

export function clientsWithMapLocation(clients: Client[]): Client[] {
  return clients.filter((client) => isValidBrazilCoordinate(client.latitude, client.longitude));
}
