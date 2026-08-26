import { afterEach, describe, expect, it, vi } from "vitest";
import { emptyCustomerAddress } from "@/domain/customerLocation";
import {
  BrasilApiPostalCodeProvider,
  LocationProviderError,
  NominatimGeocodingProvider,
} from "@/services/location/providers";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("BrasilApiPostalCodeProvider", () => {
  it("normaliza o contrato externo e suas coordenadas", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            cep: "12245000",
            state: "SP",
            city: "São José dos Campos",
            neighborhood: "Jardim Aquarius",
            street: "Rua das Flores",
            location: {
              coordinates: { latitude: "-23.2200", longitude: "-45.9000" },
            },
          }),
          { status: 200 }
        )
      )
    );

    const result = await new BrasilApiPostalCodeProvider().findByPostalCode("12245-000");
    expect(result).toEqual(
      expect.objectContaining({
        address: expect.objectContaining({
          postalCode: "12245000",
          city: "São José dos Campos",
          state: "São Paulo",
          stateCode: "SP",
        }),
        latitude: -23.22,
        longitude: -45.9,
      })
    );
  });

  it("diferencia CEP inexistente de indisponibilidade", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 404 })));
    await expect(
      new BrasilApiPostalCodeProvider().findByPostalCode("99999999")
    ).rejects.toMatchObject({ code: "NOT_FOUND" } satisfies Partial<LocationProviderError>);
  });
});

describe("NominatimGeocodingProvider", () => {
  it("converte resultado de endereço completo sem vazar o payload", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify([
            {
              lat: "-23.5614",
              lon: "-46.6559",
              addresstype: "building",
              display_name: "Av. Paulista, São Paulo",
            },
          ]),
          { status: 200 }
        )
      )
    );

    const address = {
      ...emptyCustomerAddress(),
      postalCode: "01310200",
      street: "Avenida Paulista",
      number: "1578",
      city: "São Paulo",
      state: "São Paulo",
      stateCode: "SP",
    };
    await expect(new NominatimGeocodingProvider().geocode(address)).resolves.toEqual({
      latitude: -23.5614,
      longitude: -46.6559,
      precision: "EXACT_ADDRESS",
      provider: "openstreetmap-nominatim",
    });
  });
});
