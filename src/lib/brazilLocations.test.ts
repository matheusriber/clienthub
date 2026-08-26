import { describe, expect, it } from "vitest";
import {
  isValidBrazilCoordinate,
  resolveBrazilLocation,
} from "@/lib/brazilLocations";

describe("resolveBrazilLocation", () => {
  it("preserva coordenadas exatas válidas", () => {
    expect(resolveBrazilLocation("São Paulo", "SP", -23.56, -46.64)).toEqual({
      latitude: -23.56,
      longitude: -46.64,
      precision: "exact",
    });
  });

  it("preserva a precisão aproximada de coordenadas previamente geocodificadas", () => {
    expect(resolveBrazilLocation("São Paulo", "SP", -23.5505, -46.6333, "city")?.precision).toBe(
      "city"
    );
  });

  it("usa centro conhecido da cidade e informa precisão aproximada", () => {
    expect(resolveBrazilLocation("São Paulo", "sp")).toEqual({
      latitude: -23.5505,
      longitude: -46.6333,
      precision: "city",
    });
  });

  it("aplica fallback para o centro do estado", () => {
    expect(resolveBrazilLocation("Cidade não cadastrada", "MG")?.precision).toBe("state");
  });

  it("não inventa localização quando cidade e UF são desconhecidas", () => {
    expect(resolveBrazilLocation("", "XX")).toBeNull();
  });

  it("rejeita coordenadas fora do território brasileiro", () => {
    expect(isValidBrazilCoordinate(40.7128, -74.006)).toBe(false);
  });
});
