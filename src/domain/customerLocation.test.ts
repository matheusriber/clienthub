import { describe, expect, it } from "vitest";
import {
  addressFingerprint,
  emptyCustomerAddress,
  emptyCustomerGeolocation,
  formatPostalCode,
  invalidateGeolocation,
  normalizePostalCode,
  validateCustomerAddress,
} from "@/domain/customerLocation";

describe("customerLocation", () => {
  it("normaliza e formata CEP com ou sem máscara", () => {
    expect(normalizePostalCode("12245-000")).toBe("12245000");
    expect(formatPostalCode("12245000")).toBe("12245-000");
  });

  it("invalida coordenadas quando número ou endereço muda", () => {
    const address = {
      ...emptyCustomerAddress(),
      street: "Rua das Flores",
      number: "10",
      city: "São José dos Campos",
      state: "São Paulo",
      stateCode: "SP",
    };
    const geolocation = {
      ...emptyCustomerGeolocation(),
      latitude: -23.2,
      longitude: -45.9,
      status: "RESOLVED" as const,
      precision: "EXACT_ADDRESS" as const,
      addressFingerprint: addressFingerprint(address),
    };

    expect(invalidateGeolocation(geolocation, address)).toBe(geolocation);
    expect(invalidateGeolocation(geolocation, { ...address, number: "11" })).toEqual(
      expect.objectContaining({
        latitude: null,
        longitude: null,
        status: "PENDING",
      })
    );
  });

  it("não invalida geolocalização ao alterar somente complemento", () => {
    const address = {
      ...emptyCustomerAddress(),
      street: "Av. Paulista",
      number: "1578",
      city: "São Paulo",
      state: "São Paulo",
      stateCode: "SP",
    };
    const geolocation = {
      ...emptyCustomerGeolocation(),
      status: "APPROXIMATE" as const,
      addressFingerprint: addressFingerprint(address),
    };
    expect(
      invalidateGeolocation(geolocation, { ...address, complement: "Torre A" })
    ).toBe(geolocation);
  });

  it("valida os campos obrigatórios do cadastro manual", () => {
    expect(validateCustomerAddress(emptyCustomerAddress())).toEqual([
      "Informe o logradouro.",
      "Informe o número.",
      "Informe a cidade.",
      "Informe uma UF brasileira válida.",
    ]);
  });
});
