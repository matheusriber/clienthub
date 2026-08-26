import { beforeEach, describe, expect, it, vi } from "vitest";
import { emptyCustomerAddress } from "@/domain/customerLocation";
import { AddressService } from "@/services/location/addressService";
import type {
  GeocodingProvider,
  PostalCodeProvider,
} from "@/services/location/providers";

beforeEach(() => {
  const values = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
    clear: () => values.clear(),
  });
});

const postalResult = {
  address: {
    postalCode: "12245000",
    street: "Rua das Flores",
    neighborhood: "Jardim Aquarius",
    city: "São José dos Campos",
    state: "São Paulo",
    stateCode: "SP",
  },
  latitude: -23.22,
  longitude: -45.9,
  provider: "fake-postal",
};

describe("AddressService", () => {
  it("reaproveita cache de CEP e evita requisições repetidas", async () => {
    const findByPostalCode = vi.fn().mockResolvedValue(postalResult);
    const postalProvider: PostalCodeProvider = { id: "fake-postal", findByPostalCode };
    const geocoder: GeocodingProvider = { id: "fake-geo", geocode: vi.fn() };
    const service = new AddressService(postalProvider, geocoder);

    await service.findByPostalCode("12245000");
    await service.findByPostalCode("12245000");
    expect(findByPostalCode).toHaveBeenCalledTimes(1);
  });

  it("usa coordenadas do CEP quando geocoding não encontra endereço exato", async () => {
    const service = new AddressService(
      { id: "fake-postal", findByPostalCode: vi.fn() },
      { id: "fake-geo", geocode: vi.fn().mockResolvedValue(null) }
    );
    const address = {
      ...emptyCustomerAddress(),
      ...postalResult.address,
      number: "450",
    };

    await expect(service.resolveAddress(address, postalResult)).resolves.toEqual(
      expect.objectContaining({
        latitude: -23.22,
        longitude: -45.9,
        status: "APPROXIMATE",
        precision: "POSTAL_CODE",
      })
    );
  });

  it("prefere coordenadas do CEP a um resultado estadual menos preciso", async () => {
    const service = new AddressService(
      { id: "fake-postal", findByPostalCode: vi.fn() },
      {
        id: "fake-geo",
        geocode: vi.fn().mockResolvedValue({
          latitude: -22.19,
          longitude: -48.79,
          precision: "STATE",
          provider: "fake-geo",
        }),
      }
    );
    const address = {
      ...emptyCustomerAddress(),
      ...postalResult.address,
      number: "450",
    };

    const result = await service.resolveAddress(address, postalResult);
    expect(result.precision).toBe("POSTAL_CODE");
    expect(result.latitude).toBe(-23.22);
  });

  it("cadastro manual também recebe fallback geográfico persistível", async () => {
    const service = new AddressService(
      { id: "fake-postal", findByPostalCode: vi.fn() },
      { id: "fake-geo", geocode: vi.fn().mockResolvedValue(null) }
    );
    const address = {
      ...emptyCustomerAddress(),
      street: "Rua Manual",
      number: "10",
      city: "São Paulo",
      state: "São Paulo",
      stateCode: "SP",
    };

    const result = await service.resolveAddress(address);
    expect(result.status).toBe("APPROXIMATE");
    expect(result.precision).toBe("CITY");
    expect(result.latitude).not.toBeNull();
    expect(result.longitude).not.toBeNull();
  });

  it("serializa chamadas ao geocoder para respeitar o limite do provider", async () => {
    let active = 0;
    let maxActive = 0;
    const geocode = vi.fn(async () => {
      active += 1;
      maxActive = Math.max(maxActive, active);
      await new Promise((resolve) => setTimeout(resolve, 20));
      active -= 1;
      return {
        latitude: -23.55,
        longitude: -46.63,
        precision: "EXACT_ADDRESS" as const,
        provider: "fake-geo",
      };
    });
    const service = new AddressService(
      { id: "fake-postal", findByPostalCode: vi.fn() },
      { id: "fake-geo", geocode }
    );
    const first = {
      ...emptyCustomerAddress(),
      street: "Rua A",
      number: "1",
      city: "São Paulo",
      state: "São Paulo",
      stateCode: "SP",
    };
    const second = { ...first, street: "Rua B" };

    await Promise.all([
      service.resolveAddress(first),
      service.resolveAddress(second),
    ]);
    expect(maxActive).toBe(1);
  });
});
