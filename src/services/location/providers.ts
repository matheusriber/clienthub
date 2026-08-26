import {
  normalizePostalCode,
  stateNameFromCode,
  type CustomerAddress,
  type GeocodingResult,
  type NormalizedPostalCodeResult,
} from "@/domain/customerLocation";

// Alias kept private to providers so external payloads never leak into the UI.
type JsonRecord = Record<string, unknown>;

export type LocationProviderErrorCode =
  | "INVALID_POSTAL_CODE"
  | "NOT_FOUND"
  | "UNAVAILABLE"
  | "INVALID_RESPONSE";

export class LocationProviderError extends Error {
  constructor(
    public readonly code: LocationProviderErrorCode,
    message: string
  ) {
    super(message);
    this.name = "LocationProviderError";
  }
}

export interface PostalCodeProvider {
  readonly id: string;
  findByPostalCode(
    postalCode: string,
    signal?: AbortSignal
  ): Promise<NormalizedPostalCodeResult>;
}

export interface GeocodingProvider {
  readonly id: string;
  geocode(address: CustomerAddress, signal?: AbortSignal): Promise<GeocodingResult | null>;
}

function asRecord(value: unknown): JsonRecord | null {
  return typeof value === "object" && value !== null ? (value as JsonRecord) : null;
}

function asString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function coordinate(value: unknown): number | null {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export class BrasilApiPostalCodeProvider implements PostalCodeProvider {
  readonly id = "brasil-api-cep-v2";

  async findByPostalCode(
    rawPostalCode: string,
    signal?: AbortSignal
  ): Promise<NormalizedPostalCodeResult> {
    const postalCode = normalizePostalCode(rawPostalCode);
    if (!/^\d{8}$/.test(postalCode)) {
      throw new LocationProviderError("INVALID_POSTAL_CODE", "CEP inválido.");
    }

    let response: Response;
    try {
      response = await fetch(`https://brasilapi.com.br/api/cep/v2/${postalCode}`, {
        signal,
        headers: { Accept: "application/json" },
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") throw error;
      throw new LocationProviderError(
        "UNAVAILABLE",
        "O serviço de CEP está temporariamente indisponível."
      );
    }

    if (response.status === 404) {
      throw new LocationProviderError("NOT_FOUND", "CEP não encontrado.");
    }
    if (!response.ok) {
      throw new LocationProviderError(
        "UNAVAILABLE",
        "O serviço de CEP está temporariamente indisponível."
      );
    }

    const payload = asRecord(await response.json());
    if (!payload) {
      throw new LocationProviderError("INVALID_RESPONSE", "Resposta de CEP inválida.");
    }

    const stateCode = asString(payload.state).toUpperCase();
    const city = asString(payload.city);
    if (!stateCode || !city) {
      throw new LocationProviderError("INVALID_RESPONSE", "O CEP retornou dados incompletos.");
    }

    const location = asRecord(payload.location);
    const coordinates = asRecord(location?.coordinates);
    return {
      address: {
        postalCode,
        street: asString(payload.street),
        neighborhood: asString(payload.neighborhood),
        city,
        state: stateNameFromCode(stateCode),
        stateCode,
      },
      latitude: coordinate(coordinates?.latitude),
      longitude: coordinate(coordinates?.longitude),
      provider: this.id,
    };
  }
}

function buildNominatimQuery(address: CustomerAddress): string {
  const streetLine = [address.street, address.number].filter(Boolean).join(", ");
  return [
    streetLine,
    address.neighborhood,
    address.city,
    address.stateCode,
    formatPostalCodeForQuery(address.postalCode),
    "Brasil",
  ]
    .filter(Boolean)
    .join(", ");
}

function formatPostalCodeForQuery(value: string): string {
  const digits = normalizePostalCode(value);
  return digits.length === 8 ? `${digits.slice(0, 5)}-${digits.slice(5)}` : "";
}

function precisionFromNominatim(item: JsonRecord): GeocodingResult["precision"] {
  const type = `${asString(item.addresstype)} ${asString(item.type)}`.toLowerCase();
  if (/house|building|residential|commercial|amenity/.test(type)) return "EXACT_ADDRESS";
  if (/road|street|pedestrian|highway/.test(type)) return "STREET";
  if (/postcode/.test(type)) return "POSTAL_CODE";
  if (/city|town|village|municipality/.test(type)) return "CITY";
  return "STATE";
}

export class NominatimGeocodingProvider implements GeocodingProvider {
  readonly id = "openstreetmap-nominatim";

  async geocode(address: CustomerAddress, signal?: AbortSignal): Promise<GeocodingResult | null> {
    const query = buildNominatimQuery(address);
    if (!address.city || !address.stateCode || query.length < 8) return null;

    const params = new URLSearchParams({
      q: query,
      format: "jsonv2",
      addressdetails: "1",
      limit: "1",
      countrycodes: "br",
      "accept-language": "pt-BR",
    });

    let response: Response;
    try {
      response = await fetch(`https://nominatim.openstreetmap.org/search?${params}`, {
        signal,
        headers: { Accept: "application/json" },
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") throw error;
      throw new LocationProviderError(
        "UNAVAILABLE",
        "O serviço de geolocalização está temporariamente indisponível."
      );
    }

    if (!response.ok) {
      throw new LocationProviderError(
        "UNAVAILABLE",
        "O serviço de geolocalização está temporariamente indisponível."
      );
    }

    const payload: unknown = await response.json();
    if (!Array.isArray(payload) || payload.length === 0) return null;
    const first = asRecord(payload[0]);
    if (!first) return null;
    const latitude = coordinate(first.lat);
    const longitude = coordinate(first.lon);
    if (latitude == null || longitude == null) return null;

    return {
      latitude,
      longitude,
      precision: precisionFromNominatim(first),
      provider: this.id,
    };
  }
}
