import { describe, expect, it } from "vitest";
import {
  emptyCustomerLocation,
  type GeolocationStatus,
} from "@/domain/customerLocation";
import { normalizeClient, seedClients } from "@/data/seedData";

describe("normalizeClient location migration", () => {
  it.each<GeolocationStatus>(["PENDING", "FAILED"])(
    "preserva status %s sem recriar coordenadas aproximadas",
    (status) => {
      const address = {
        ...emptyCustomerLocation().address,
        street: "Rua Alterada",
        number: "10",
        city: "São Paulo",
        state: "São Paulo",
        stateCode: "SP",
      };
      const normalized = normalizeClient({
        ...seedClients[0],
        cidade: "São Paulo",
        estado: "SP",
        latitude: null,
        longitude: null,
        localizacao: {
          address,
          postalCodeCoordinates: null,
          geolocation: {
            ...emptyCustomerLocation().geolocation,
            status,
          },
        },
      });

      expect(normalized.localizacao?.geolocation.status).toBe(status);
      expect(normalized.latitude).toBeNull();
      expect(normalized.longitude).toBeNull();
      expect(normalized.precisaoLocalizacao).toBeNull();
    }
  );
});
