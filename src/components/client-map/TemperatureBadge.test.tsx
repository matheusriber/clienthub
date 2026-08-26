import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TemperatureBadge } from "@/components/client-map/TemperatureBadge";

describe("TemperatureBadge", () => {
  it("comunica temperatura por texto e símbolo, não apenas por cor", () => {
    render(<TemperatureBadge temperature="VERY_HOT" />);
    expect(screen.getByText("Muito Quente")).toBeInTheDocument();
    expect(screen.getByLabelText("Temperatura: Muito Quente")).toBeInTheDocument();
  });

  it("exibe clientes ainda não classificados", () => {
    render(<TemperatureBadge temperature={null} />);
    expect(screen.getByText("Sem classificação")).toBeInTheDocument();
  });
});
