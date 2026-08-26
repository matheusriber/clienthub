export type LocationPrecision = "exact" | "city" | "state";

export interface ResolvedLocation {
  latitude: number;
  longitude: number;
  precision: LocationPrecision;
}

export function isLocationPrecision(value: unknown): value is LocationPrecision {
  return value === "exact" || value === "city" || value === "state";
}

const CITY_CENTERS: Record<string, readonly [number, number]> = {
  "AM|MANAUS": [-3.119, -60.0217],
  "BA|SALVADOR": [-12.9714, -38.5014],
  "CE|FORTALEZA": [-3.7319, -38.5267],
  "DF|BRASILIA": [-15.7939, -47.8828],
  "MG|BELO HORIZONTE": [-19.9167, -43.9345],
  "PE|RECIFE": [-8.0476, -34.877],
  "PR|CURITIBA": [-25.4284, -49.2733],
  "RJ|RIO DE JANEIRO": [-22.9068, -43.1729],
  "RS|PORTO ALEGRE": [-30.0346, -51.2177],
  "SC|FLORIANOPOLIS": [-27.5949, -48.5482],
  "SP|CAMPINAS": [-22.9099, -47.0626],
  "SP|SAO PAULO": [-23.5505, -46.6333],
};

const STATE_CENTERS: Record<string, readonly [number, number]> = {
  AC: [-9.0238, -70.812],
  AL: [-9.5713, -36.782],
  AM: [-3.4168, -65.8561],
  AP: [1.41, -51.77],
  BA: [-12.5797, -41.7007],
  CE: [-5.4984, -39.3206],
  DF: [-15.7998, -47.8645],
  ES: [-19.1834, -40.3089],
  GO: [-15.827, -49.8362],
  MA: [-4.9609, -45.2744],
  MG: [-18.5122, -44.555],
  MS: [-20.7722, -54.7852],
  MT: [-12.6819, -56.9211],
  PA: [-3.4168, -52.2186],
  PB: [-7.24, -36.782],
  PE: [-8.8137, -36.9541],
  PI: [-7.7183, -42.7289],
  PR: [-24.89, -51.55],
  RJ: [-22.9099, -43.2095],
  RN: [-5.4026, -36.9541],
  RO: [-10.83, -63.34],
  RR: [2.7376, -62.0751],
  RS: [-30.0346, -53.092],
  SC: [-27.2423, -50.2189],
  SE: [-10.5741, -37.3857],
  SP: [-22.19, -48.79],
  TO: [-10.1753, -48.2982],
};

function normalizeLocationPart(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toUpperCase();
}

export function isValidBrazilCoordinate(latitude: unknown, longitude: unknown): boolean {
  return (
    typeof latitude === "number" &&
    Number.isFinite(latitude) &&
    latitude >= -34 &&
    latitude <= 6 &&
    typeof longitude === "number" &&
    Number.isFinite(longitude) &&
    longitude >= -74 &&
    longitude <= -32
  );
}

export function resolveBrazilLocation(
  city: string,
  state: string,
  latitude?: number | null,
  longitude?: number | null,
  existingPrecision?: LocationPrecision | null
): ResolvedLocation | null {
  if (isValidBrazilCoordinate(latitude, longitude)) {
    return {
      latitude: latitude as number,
      longitude: longitude as number,
      precision: isLocationPrecision(existingPrecision) ? existingPrecision : "exact",
    };
  }

  const normalizedState = normalizeLocationPart(state).slice(0, 2);
  const normalizedCity = normalizeLocationPart(city);
  const cityCenter = CITY_CENTERS[`${normalizedState}|${normalizedCity}`];
  if (cityCenter) {
    return { latitude: cityCenter[0], longitude: cityCenter[1], precision: "city" };
  }

  const stateCenter = STATE_CENTERS[normalizedState];
  if (stateCenter) {
    return { latitude: stateCenter[0], longitude: stateCenter[1], precision: "state" };
  }

  return null;
}

export const LOCATION_PRECISION_LABEL: Record<LocationPrecision, string> = {
  exact: "Localização exata",
  city: "Centro aproximado da cidade",
  state: "Centro aproximado do estado",
};
