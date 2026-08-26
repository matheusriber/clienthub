import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { BrowserRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Client } from "@/data/seedData";
import { normalizeClient, seedClients } from "@/data/seedData";
import ClientMap from "@/pages/app/ClientMap";

const mockState = vi.hoisted(() => ({ clients: [] as Client[] }));

vi.mock("@/contexts/DataContext", () => ({
  useData: () => ({ clients: mockState.clients }),
}));

vi.mock("@/components/client-map/BrazilClientMap", () => ({
  BrazilClientMap: ({ clients }: { clients: Client[] }) => (
    <div data-testid="map-client-names">{clients.map((client) => client.nome).join(",")}</div>
  ),
}));

const hotClient = {
  ...normalizeClient(seedClients[0]),
  id: 201,
  nome: "Cliente Quente",
  temperatura: "VERY_HOT" as const,
};
const coldClient = {
  ...normalizeClient(seedClients[1]),
  id: 202,
  nome: "Cliente Frio",
  temperatura: "COLD" as const,
};

function renderPage() {
  return render(
    <BrowserRouter>
      <ClientMap />
    </BrowserRouter>
  );
}

describe("ClientMap", () => {
  beforeEach(() => {
    mockState.clients = [hotClient, coldClient];
  });

  it("renderiza indicadores e filtra mapa/lista por temperatura", async () => {
    renderPage();

    expect(screen.getByText("Muito Quentes").parentElement?.parentElement).toHaveTextContent("1");
    fireEvent.change(screen.getByLabelText("Filtrar por temperatura"), {
      target: { value: "VERY_HOT" },
    });

    await waitFor(() => {
      expect(screen.getByTestId("map-client-names")).toHaveTextContent("Cliente Quente");
      expect(screen.getByTestId("map-client-names")).not.toHaveTextContent("Cliente Frio");
    });
  });

  it("exibe estado vazio quando não há clientes", () => {
    mockState.clients = [];
    renderPage();
    expect(
      screen.getByText("Ainda não existem clientes disponíveis no mapa.")
    ).toBeInTheDocument();
  });
});
