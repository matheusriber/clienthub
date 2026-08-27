import { describe, expect, it } from "vitest";
import { normalizeClient, seedClients } from "@/data/seedData";
import { updateCustomerTemperature } from "@/domain/updateCustomerTemperature";
import type { CustomerTemperature } from "@/domain/customerTemperature";

const client = normalizeClient(seedClients[0]);

function update(overrides: Partial<Parameters<typeof updateCustomerTemperature>[0]> = {}) {
  return updateCustomerTemperature({
    clients: [client],
    clientId: client.id,
    temperature: "HOT",
    note: "Cliente interessado em expansão.",
    actor: { id: "user-10", name: "Maria Comercial" },
    canMutate: true,
    changedAt: "2026-08-26T13:32:00.000Z",
    historyId: "history-1",
    ...overrides,
  });
}

describe("updateCustomerTemperature", () => {
  it("permite alteração e registra histórico completo", () => {
    const result = update();

    expect(result.status).toBe("ok");
    expect(result.clients[0].temperatura).toBe("HOT");
    expect(result.clients[0].temperaturaAtualizadaPor).toBe("Maria Comercial");
    expect(result.clients[0].historicoTemperatura).toEqual([
      expect.objectContaining({
        previousTemperature: null,
        temperature: "HOT",
        changedById: "user-10",
        note: "Cliente interessado em expansão.",
      }),
    ]);
  });

  it("rejeita usuário sem permissão sem alterar os dados", () => {
    const clients = [client];
    const result = update({ clients, canMutate: false });

    expect(result.status).toBe("forbidden");
    expect(result.clients).toBe(clients);
    expect(result.clients[0].temperatura).toBeNull();
  });

  it("rejeita atualização sem ator autenticado", () => {
    const result = update({ actor: null });
    expect(result.status).toBe("forbidden");
  });

  it("rejeita temperatura inválida em runtime", () => {
    const result = update({ temperature: "BOILING" as CustomerTemperature });
    expect(result.status).toBe("invalid");
  });

  it("retorna not-found para cliente inexistente", () => {
    const result = update({ clientId: 999999 });
    expect(result.status).toBe("not-found");
  });

  it("não duplica histórico ao salvar a mesma temperatura sem observação", () => {
    const first = update();
    const second = update({
      clients: first.clients,
      note: "",
      historyId: "history-2",
    });
    expect(second.clients[0].historicoTemperatura).toHaveLength(1);
  });
});
