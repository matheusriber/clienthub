import {
  addressFingerprint,
  normalizePostalCode,
  type CustomerAddress,
  type CustomerGeolocation,
  type NormalizedPostalCodeResult,
} from "@/domain/customerLocation";
import { isValidBrazilCoordinate, resolveBrazilLocation } from "@/lib/brazilLocations";
import {
  BrasilApiPostalCodeProvider,
  NominatimGeocodingProvider,
  type GeocodingProvider,
  type PostalCodeProvider,
} from "@/services/location/providers";

const CACHE_KEY = "ch-location-cache-v1";
const POSTAL_CODE_TTL = 30 * 24 * 60 * 60 * 1000;
const GEOCODING_TTL = 90 * 24 * 60 * 60 * 1000;
const MIN_GEOCODING_INTERVAL = 1100;

interface CacheEntry<T> {
  expiresAt: number;
  value: T;
}

interface LocationCache {
  postalCodes: Record<string, CacheEntry<NormalizedPostalCodeResult>>;
  geocoding: Record<string, CacheEntry<CustomerGeolocation>>;
}

function emptyCache(): LocationCache {
  return { postalCodes: {}, geocoding: {} };
}

function loadCache(): LocationCache {
  if (typeof localStorage === "undefined") return emptyCache();
  try {
    const parsed = JSON.parse(localStorage.getItem(CACHE_KEY) ?? "{}") as Partial<LocationCache>;
    return {
      postalCodes: parsed.postalCodes ?? {},
      geocoding: parsed.geocoding ?? {},
    };
  } catch {
    return emptyCache();
  }
}

function persistCache(cache: LocationCache) {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
  } catch {
    // Cache failure must never prevent client creation.
  }
}

function readValid<T>(entry: CacheEntry<T> | undefined): T | null {
  return entry && entry.expiresAt > Date.now() ? entry.value : null;
}

export class AddressService {
  private readonly postalRequests = new Map<string, Promise<NormalizedPostalCodeResult>>();
  private readonly geocodingRequests = new Map<string, Promise<CustomerGeolocation>>();
  private geocodingQueue: Promise<void> = Promise.resolve();
  private lastGeocodingAt = 0;

  constructor(
    private readonly postalCodeProvider: PostalCodeProvider = new BrasilApiPostalCodeProvider(),
    private readonly geocodingProvider: GeocodingProvider = new NominatimGeocodingProvider()
  ) {}

  async findByPostalCode(
    postalCode: string,
    signal?: AbortSignal
  ): Promise<NormalizedPostalCodeResult> {
    postalCode = normalizePostalCode(postalCode);
    const cache = loadCache();
    const cached = readValid(cache.postalCodes[postalCode]);
    if (cached) return cached;

    const pending = signal ? undefined : this.postalRequests.get(postalCode);
    if (pending) return pending;

    const request = this.postalCodeProvider
      .findByPostalCode(postalCode, signal)
      .then((result) => {
        const latest = loadCache();
        latest.postalCodes[postalCode] = {
          value: result,
          expiresAt: Date.now() + POSTAL_CODE_TTL,
        };
        persistCache(latest);
        return result;
      })
      .finally(() => {
        if (!signal) this.postalRequests.delete(postalCode);
      });
    if (!signal) this.postalRequests.set(postalCode, request);
    return request;
  }

  async resolveAddress(
    address: CustomerAddress,
    postalFallback?: NormalizedPostalCodeResult | null,
    signal?: AbortSignal
  ): Promise<CustomerGeolocation> {
    const fingerprint = addressFingerprint(address);
    const cache = loadCache();
    const cached = readValid(cache.geocoding[fingerprint]);
    if (cached) return cached;

    const pending = signal ? undefined : this.geocodingRequests.get(fingerprint);
    if (pending) return pending;

    const request = this.resolveAddressUncached(address, postalFallback, signal)
      .then((result) => {
        if (result.status !== "FAILED") {
          const latest = loadCache();
          latest.geocoding[fingerprint] = {
            value: result,
            expiresAt: Date.now() + GEOCODING_TTL,
          };
          persistCache(latest);
        }
        return result;
      })
      .finally(() => {
        if (!signal) this.geocodingRequests.delete(fingerprint);
      });
    if (!signal) this.geocodingRequests.set(fingerprint, request);
    return request;
  }

  private async resolveAddressUncached(
    address: CustomerAddress,
    postalFallback?: NormalizedPostalCodeResult | null,
    signal?: AbortSignal
  ): Promise<CustomerGeolocation> {
    try {
      const result = await this.runQueuedGeocoding(address, signal);
      if (result && isValidBrazilCoordinate(result.latitude, result.longitude)) {
        const postalCoordinatesAreBetter =
          postalFallback &&
          isValidBrazilCoordinate(postalFallback.latitude, postalFallback.longitude) &&
          (result.precision === "CITY" || result.precision === "STATE");
        if (!postalCoordinatesAreBetter) {
          return {
            latitude: result.latitude,
            longitude: result.longitude,
            status: result.precision === "EXACT_ADDRESS" ? "RESOLVED" : "APPROXIMATE",
            precision: result.precision,
            geocodedAt: new Date().toISOString(),
            provider: result.provider,
            addressFingerprint: addressFingerprint(address),
          };
        }
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") throw error;
      // Continue through explicit approximate fallbacks.
    }

    if (
      postalFallback &&
      isValidBrazilCoordinate(postalFallback.latitude, postalFallback.longitude)
    ) {
      return {
        latitude: postalFallback.latitude,
        longitude: postalFallback.longitude,
        status: "APPROXIMATE",
        precision: "POSTAL_CODE",
        geocodedAt: new Date().toISOString(),
        provider: postalFallback.provider,
        addressFingerprint: addressFingerprint(address),
      };
    }

    const fallback = resolveBrazilLocation(address.city, address.stateCode);
    if (fallback) {
      return {
        latitude: fallback.latitude,
        longitude: fallback.longitude,
        status: "APPROXIMATE",
        precision: fallback.precision === "city" ? "CITY" : "STATE",
        geocodedAt: new Date().toISOString(),
        provider: "clienthub-offline-fallback",
        addressFingerprint: addressFingerprint(address),
      };
    }

    return {
      latitude: null,
      longitude: null,
      status: "FAILED",
      precision: null,
      geocodedAt: new Date().toISOString(),
      provider: null,
      addressFingerprint: addressFingerprint(address),
    };
  }

  private async runQueuedGeocoding(
    address: CustomerAddress,
    signal?: AbortSignal
  ) {
    const previous = this.geocodingQueue;
    let release = () => {};
    this.geocodingQueue = new Promise<void>((resolve) => {
      release = resolve;
    });
    await previous;
    try {
      if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
      const wait = Math.max(0, MIN_GEOCODING_INTERVAL - (Date.now() - this.lastGeocodingAt));
      if (wait > 0) {
        await new Promise<void>((resolve, reject) => {
          const timeout = window.setTimeout(resolve, wait);
          signal?.addEventListener(
            "abort",
            () => {
              window.clearTimeout(timeout);
              reject(new DOMException("Aborted", "AbortError"));
            },
            { once: true }
          );
        });
      }
      this.lastGeocodingAt = Date.now();
      return await this.geocodingProvider.geocode(address, signal);
    } finally {
      release();
    }
  }
}

export const addressService = new AddressService();
