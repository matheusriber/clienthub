export type GeolocationStatus = "PENDING" | "RESOLVED" | "APPROXIMATE" | "FAILED";

export type GeolocationPrecision =
  | "EXACT_ADDRESS"
  | "STREET"
  | "POSTAL_CODE"
  | "CITY"
  | "STATE";

export interface CustomerAddress {
  postalCode: string;
  street: string;
  number: string;
  complement: string;
  neighborhood: string;
  city: string;
  state: string;
  stateCode: string;
  country: "Brasil";
}

export interface CustomerGeolocation {
  latitude: number | null;
  longitude: number | null;
  status: GeolocationStatus;
  precision: GeolocationPrecision | null;
  geocodedAt: string | null;
  provider: string | null;
  addressFingerprint: string | null;
}

export interface CustomerLocation {
  address: CustomerAddress;
  geolocation: CustomerGeolocation;
  postalCodeCoordinates: {
    latitude: number;
    longitude: number;
    provider: string;
  } | null;
}

export interface NormalizedPostalCodeResult {
  address: Omit<CustomerAddress, "number" | "complement" | "country">;
  latitude: number | null;
  longitude: number | null;
  provider: string;
}

export interface GeocodingResult {
  latitude: number;
  longitude: number;
  precision: GeolocationPrecision;
  provider: string;
}

const BRAZILIAN_STATES: Record<string, string> = {
  AC: "Acre",
  AL: "Alagoas",
  AP: "Amapá",
  AM: "Amazonas",
  BA: "Bahia",
  CE: "Ceará",
  DF: "Distrito Federal",
  ES: "Espírito Santo",
  GO: "Goiás",
  MA: "Maranhão",
  MT: "Mato Grosso",
  MS: "Mato Grosso do Sul",
  MG: "Minas Gerais",
  PA: "Pará",
  PB: "Paraíba",
  PR: "Paraná",
  PE: "Pernambuco",
  PI: "Piauí",
  RJ: "Rio de Janeiro",
  RN: "Rio Grande do Norte",
  RS: "Rio Grande do Sul",
  RO: "Rondônia",
  RR: "Roraima",
  SC: "Santa Catarina",
  SP: "São Paulo",
  SE: "Sergipe",
  TO: "Tocantins",
};

export function stateNameFromCode(stateCode: string): string {
  return BRAZILIAN_STATES[stateCode.trim().toUpperCase()] ?? "";
}

export function normalizePostalCode(value: string): string {
  return value.replace(/\D/g, "").slice(0, 8);
}

export function isCompletePostalCode(value: string): boolean {
  return /^\d{8}$/.test(normalizePostalCode(value));
}

export function formatPostalCode(value: string): string {
  const digits = normalizePostalCode(value);
  if (digits.length <= 5) return digits;
  return `${digits.slice(0, 5)}-${digits.slice(5)}`;
}

export function emptyCustomerAddress(): CustomerAddress {
  return {
    postalCode: "",
    street: "",
    number: "",
    complement: "",
    neighborhood: "",
    city: "",
    state: "",
    stateCode: "",
    country: "Brasil",
  };
}

export function emptyCustomerGeolocation(): CustomerGeolocation {
  return {
    latitude: null,
    longitude: null,
    status: "PENDING",
    precision: null,
    geocodedAt: null,
    provider: null,
    addressFingerprint: null,
  };
}

export function emptyCustomerLocation(): CustomerLocation {
  return {
    address: emptyCustomerAddress(),
    geolocation: emptyCustomerGeolocation(),
    postalCodeCoordinates: null,
  };
}

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, " ");
}

export function addressFingerprint(address: CustomerAddress): string {
  return [
    normalizePostalCode(address.postalCode),
    normalizeText(address.street),
    normalizeText(address.number),
    normalizeText(address.neighborhood),
    normalizeText(address.city),
    normalizeText(address.stateCode),
  ].join("|");
}

export function invalidateGeolocation(
  previous: CustomerGeolocation,
  nextAddress: CustomerAddress
): CustomerGeolocation {
  const nextFingerprint = addressFingerprint(nextAddress);
  if (previous.addressFingerprint === nextFingerprint) return previous;
  return {
    ...emptyCustomerGeolocation(),
    status: "PENDING",
  };
}

export function hasMapCoordinates(location: CustomerLocation | null | undefined): boolean {
  return (
    location?.geolocation.latitude != null &&
    location.geolocation.longitude != null &&
    (location.geolocation.status === "RESOLVED" ||
      location.geolocation.status === "APPROXIMATE")
  );
}

export function validateCustomerAddress(address: CustomerAddress): string[] {
  const errors: string[] = [];
  if (address.street.trim().length < 2) errors.push("Informe o logradouro.");
  if (!address.number.trim()) errors.push("Informe o número.");
  if (address.city.trim().length < 2) errors.push("Informe a cidade.");
  if (!BRAZILIAN_STATES[address.stateCode.trim().toUpperCase()]) {
    errors.push("Informe uma UF brasileira válida.");
  }
  return errors;
}

export const GEOLOCATION_STATUS_LABEL: Record<GeolocationStatus, string> = {
  PENDING: "Localização pendente",
  RESOLVED: "Localização identificada",
  APPROXIMATE: "Localização aproximada",
  FAILED: "Localização não identificada",
};

export const GEOLOCATION_PRECISION_LABEL: Record<GeolocationPrecision, string> = {
  EXACT_ADDRESS: "Endereço exato",
  STREET: "Logradouro",
  POSTAL_CODE: "CEP",
  CITY: "Centro da cidade",
  STATE: "Centro do estado",
};
