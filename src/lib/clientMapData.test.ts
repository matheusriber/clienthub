import { describe, expect, it } from "vitest";
import type { Client } from "@/data/seedData";
import { normalizeClient, seedClients } from "@/data/seedData";
import {
  filterMapClients,
  summarizeMapClients,
  type ClientMapFilters,
} from "@/lib/clientMapData";

const base = normalizeClient(seedClients[0]);
const filters: ClientMapFilters = {
  search: "",
  temperature: "",
  state: "",
  city: "",
  csm: "",
  segment: "",
};

const clients: Client[] = [
  { ...base, id: 101, nome: "Cliente Quente", temperatura: "VERY_HOT" },
  {
    ...base,
    id: 102,
    nome: "Cliente sem classificação",
    estado: "XX",
    cidade: "",
    temperatura: null,
    latitude: null,
    longitude: null,
    precisaoLocalizacao: null,
  },
];

describe("dados do mapa de clientes", () => {
  it("calcula KPIs incluindo clientes sem temperatura e localização", () => {
    const summary = summarizeMapClients(clients);
    expect(summary.total).toBe(2);
    expect(summary.byTemperature.VERY_HOT).toBe(1);
    expect(summary.unclassified).toBe(1);
    expect(summary.withoutLocation).toBe(1);
  });

  it("filtra por temperatura e mantém os KPIs coerentes com o resultado", () => {
    const filtered = filterMapClients(clients, { ...filters, temperature: "VERY_HOT" });
    expect(filtered.map((client) => client.id)).toEqual([101]);
    expect(summarizeMapClients(filtered).total).toBe(1);
  });

  it("busca sem diferenciar acentos ou caixa", () => {
    const filtered = filterMapClients(clients, { ...filters, search: "classificacao" });
    expect(filtered.map((client) => client.id)).toEqual([102]);
  });

  it("filtra explicitamente clientes sem classificação", () => {
    const filtered = filterMapClients(clients, {
      ...filters,
      temperature: "UNCLASSIFIED",
    });
    expect(filtered.map((client) => client.id)).toEqual([102]);
  });
});
