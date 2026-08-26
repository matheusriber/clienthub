import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  MapPin,
  Pencil,
  RotateCcw,
} from "lucide-react";
import {
  GEOLOCATION_PRECISION_LABEL,
  GEOLOCATION_STATUS_LABEL,
  addressFingerprint,
  emptyCustomerGeolocation,
  formatPostalCode,
  invalidateGeolocation,
  isCompletePostalCode,
  normalizePostalCode,
  stateNameFromCode,
  validateCustomerAddress,
  type CustomerAddress,
  type CustomerLocation,
  type NormalizedPostalCodeResult,
} from "@/domain/customerLocation";
import { AddressService, addressService } from "@/services/location/addressService";
import { LocationProviderError } from "@/services/location/providers";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type LookupStatus = "idle" | "loading" | "success" | "not-found" | "error";
type GeocodingUiStatus = "idle" | "loading";

interface AddressFormProps {
  value: CustomerLocation;
  onChange: (location: CustomerLocation) => void;
  disabled?: boolean;
  autoGeocode?: boolean;
  service?: Pick<AddressService, "findByPostalCode" | "resolveAddress">;
}

const fieldClass = "bg-secondary/40";

export function AddressForm({
  value,
  onChange,
  disabled = false,
  autoGeocode = true,
  service = addressService,
}: AddressFormProps) {
  const hasExistingAddress = Boolean(
    value.address.street || value.address.city || value.address.stateCode
  );
  const [manualMode, setManualMode] = useState(
    !value.address.postalCode && hasExistingAddress
  );
  const [lookupStatus, setLookupStatus] = useState<LookupStatus>(
    value.address.postalCode && hasExistingAddress ? "success" : "idle"
  );
  const [lookupMessage, setLookupMessage] = useState("");
  const [postalCodeTouched, setPostalCodeTouched] = useState(false);
  const [geocodingStatus, setGeocodingStatus] = useState<GeocodingUiStatus>("idle");
  const [validationMessage, setValidationMessage] = useState("");
  const lastRequestedPostalCode = useRef(
    hasExistingAddress ? normalizePostalCode(value.address.postalCode) : ""
  );
  const resolvedPostalCode = useRef(
    hasExistingAddress ? normalizePostalCode(value.address.postalCode) : ""
  );
  const latestValue = useRef(value);
  latestValue.current = value;
  const postalFallback = useRef<NormalizedPostalCodeResult | null>(
    value.postalCodeCoordinates
      ? {
          address: {
            postalCode: value.address.postalCode,
            street: value.address.street,
            neighborhood: value.address.neighborhood,
            city: value.address.city,
            state: value.address.state,
            stateCode: value.address.stateCode,
          },
          ...value.postalCodeCoordinates,
        }
      : null
  );
  const lookupController = useRef<AbortController | null>(null);
  const geocodingController = useRef<AbortController | null>(null);
  const lookupSequence = useRef(0);
  const geocodingSequence = useRef(0);

  const updateAddress = useCallback(
    (patch: Partial<CustomerAddress>) => {
      const currentLocation = latestValue.current;
      const address: CustomerAddress = {
        ...currentLocation.address,
        ...patch,
        stateCode:
          patch.stateCode !== undefined
            ? patch.stateCode.toUpperCase().slice(0, 2)
            : currentLocation.address.stateCode,
        country: "Brasil",
      };
      if (patch.stateCode !== undefined) {
        address.state = stateNameFromCode(address.stateCode);
      }
      if (
        addressFingerprint(address) !==
        addressFingerprint(currentLocation.address)
      ) {
        geocodingController.current?.abort();
        geocodingSequence.current += 1;
        setGeocodingStatus("idle");
      }
      const nextLocation: CustomerLocation = {
        address,
        geolocation: invalidateGeolocation(currentLocation.geolocation, address),
        postalCodeCoordinates:
          patch.postalCode !== undefined &&
          normalizePostalCode(patch.postalCode) !==
            normalizePostalCode(currentLocation.address.postalCode)
            ? null
            : currentLocation.postalCodeCoordinates,
      };
      latestValue.current = nextLocation;
      onChange(nextLocation);
      setValidationMessage("");
    },
    [onChange]
  );

  const resolveLocation = useCallback(
    async (location: CustomerLocation) => {
      const errors = validateCustomerAddress(location.address);
      if (errors.length > 0) {
        setValidationMessage(errors[0]);
        return;
      }

      geocodingController.current?.abort();
      const controller = new AbortController();
      geocodingController.current = controller;
      const sequence = ++geocodingSequence.current;
      setGeocodingStatus("loading");
      setValidationMessage("");
      try {
        const geolocation = await service.resolveAddress(
          location.address,
          postalFallback.current,
          controller.signal
        );
        if (sequence !== geocodingSequence.current) return;
        onChange({
          address: location.address,
          geolocation,
          postalCodeCoordinates: location.postalCodeCoordinates,
        });
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
        if (sequence !== geocodingSequence.current) return;
        onChange({
          address: location.address,
          geolocation: {
            ...emptyCustomerGeolocation(),
            status: "FAILED",
            geocodedAt: new Date().toISOString(),
            addressFingerprint: addressFingerprint(location.address),
          },
          postalCodeCoordinates: location.postalCodeCoordinates,
        });
      } finally {
        if (sequence === geocodingSequence.current) setGeocodingStatus("idle");
      }
    },
    [onChange, service]
  );

  const lookupPostalCode = useCallback(
    async (postalCode: string, force = false) => {
      if (disabled || !isCompletePostalCode(postalCode)) return;
      const normalized = normalizePostalCode(postalCode);
      if (!force && lastRequestedPostalCode.current === normalized) return;
      lastRequestedPostalCode.current = normalized;
      lookupController.current?.abort();
      geocodingController.current?.abort();
      const controller = new AbortController();
      lookupController.current = controller;
      const sequence = ++lookupSequence.current;
      setLookupStatus("loading");
      setLookupMessage("");
      setValidationMessage("");

      try {
        const result = await service.findByPostalCode(normalized, controller.signal);
        if (sequence !== lookupSequence.current) return;
        postalFallback.current = result;
        const currentLocation = latestValue.current;
        const postalCodeChanged = resolvedPostalCode.current !== normalized;
        const address: CustomerAddress = {
          ...currentLocation.address,
          ...result.address,
          postalCode: normalized,
          number: postalCodeChanged ? "" : currentLocation.address.number,
          complement: postalCodeChanged ? "" : currentLocation.address.complement,
          country: "Brasil",
        };
        const hasCoordinates =
          result.latitude != null && result.longitude != null;
        const geolocation = hasCoordinates
          ? {
              latitude: result.latitude,
              longitude: result.longitude,
              status: "APPROXIMATE" as const,
              precision: "POSTAL_CODE" as const,
              geocodedAt: new Date().toISOString(),
              provider: result.provider,
              addressFingerprint: addressFingerprint(address),
            }
          : emptyCustomerGeolocation();
        onChange({
          address,
          geolocation,
          postalCodeCoordinates: hasCoordinates
            ? {
                latitude: result.latitude as number,
                longitude: result.longitude as number,
                provider: result.provider,
              }
            : null,
        });
        setManualMode(false);
        setLookupStatus("success");
        setLookupMessage("Endereço localizado.");
        resolvedPostalCode.current = normalized;
      } catch (error) {
        if (sequence !== lookupSequence.current) return;
        if (error instanceof DOMException && error.name === "AbortError") {
          lastRequestedPostalCode.current = "";
          setLookupStatus("idle");
          return;
        }
        const notFound =
          error instanceof LocationProviderError && error.code === "NOT_FOUND";
        setLookupStatus(notFound ? "not-found" : "error");
        setLookupMessage(
          notFound
            ? "Não conseguimos localizar este CEP."
            : "O serviço de CEP está indisponível no momento."
        );
      }
    },
    [disabled, onChange, service]
  );

  useEffect(() => {
    const postalCode = normalizePostalCode(value.address.postalCode);
    if (postalCode.length === 8) void lookupPostalCode(postalCode);
  }, [value.address.postalCode, lookupPostalCode]);

  useEffect(() => {
    if (!autoGeocode || disabled || geocodingStatus === "loading") return;
    if (value.geolocation.status !== "PENDING") return;
    if (validateCustomerAddress(value.address).length > 0) return;
    const timeout = window.setTimeout(() => void resolveLocation(value), 900);
    return () => window.clearTimeout(timeout);
  }, [autoGeocode, disabled, geocodingStatus, resolveLocation, value]);

  useEffect(
    () => () => {
      lookupController.current?.abort();
      geocodingController.current?.abort();
    },
    []
  );

  const handlePostalCodeChange = (rawValue: string) => {
    const previous = normalizePostalCode(latestValue.current.address.postalCode);
    const postalCode = normalizePostalCode(rawValue);
    if (postalCode !== previous) {
      postalFallback.current = null;
      lastRequestedPostalCode.current = "";
      lookupSequence.current += 1;
      geocodingSequence.current += 1;
      lookupController.current?.abort();
      geocodingController.current?.abort();
      setLookupStatus("idle");
      setLookupMessage("");
    }
    updateAddress({ postalCode });
    if (postalCode.length === 8) void lookupPostalCode(postalCode);
  };

  const showAddressFields =
    manualMode || lookupStatus === "success" || hasExistingAddress;
  const geolocation = value.geolocation;
  const locationReady =
    geolocation.status === "RESOLVED" || geolocation.status === "APPROXIMATE";

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="address-postal-code">CEP</Label>
        <Input
          id="address-postal-code"
          inputMode="numeric"
          autoComplete="postal-code"
          maxLength={9}
          className={fieldClass}
          value={formatPostalCode(value.address.postalCode)}
          onChange={(event) => handlePostalCodeChange(event.target.value)}
          onBlur={() => setPostalCodeTouched(true)}
          placeholder="00000-000"
          disabled={disabled}
          aria-describedby="address-postal-feedback"
        />
        <div id="address-postal-feedback" className="min-h-5 text-xs">
          {lookupStatus === "loading" && (
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Buscando endereço...
            </span>
          )}
          {lookupStatus === "success" && (
            <span className="inline-flex items-center gap-1.5 text-success">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {lookupMessage}
            </span>
          )}
          {(lookupStatus === "not-found" || lookupStatus === "error") && (
            <span className="inline-flex items-start gap-1.5 text-warning">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              {lookupMessage} Confira o CEP ou preencha o endereço manualmente.
            </span>
          )}
          {postalCodeTouched &&
            normalizePostalCode(value.address.postalCode).length > 0 &&
            normalizePostalCode(value.address.postalCode).length < 8 && (
              <span className="text-destructive">CEP deve conter 8 dígitos.</span>
            )}
        </div>
      </div>

      {!disabled &&
        !manualMode &&
        lookupStatus !== "success" &&
        lookupStatus !== "loading" && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setManualMode(true)}
        >
          <Pencil className="mr-2 h-3.5 w-3.5" />
          Não sei o CEP / Preencher manualmente
        </Button>
      )}

      {(lookupStatus === "not-found" || lookupStatus === "error") && !disabled && (
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => {
              lastRequestedPostalCode.current = "";
              void lookupPostalCode(value.address.postalCode, true);
            }}
          >
            <RotateCcw className="mr-2 h-3.5 w-3.5" />
            Tentar novamente
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => setManualMode(true)}>
            Preencher endereço manualmente
          </Button>
        </div>
      )}

      {showAddressFields && (
        <div className="space-y-4 rounded-xl border border-border/60 bg-secondary/10 p-4">
          <div className="grid gap-3 sm:grid-cols-[1fr_120px]">
            <div className="space-y-2">
              <Label htmlFor="address-street">Logradouro *</Label>
              <Input
                id="address-street"
                autoComplete="street-address"
                className={fieldClass}
                value={value.address.street}
                onChange={(event) => updateAddress({ street: event.target.value })}
                disabled={disabled}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="address-number">Número *</Label>
              <Input
                id="address-number"
                className={fieldClass}
                value={value.address.number}
                onChange={(event) => updateAddress({ number: event.target.value })}
                disabled={disabled}
                placeholder="S/N"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="address-complement">Complemento</Label>
            <Input
              id="address-complement"
              className={fieldClass}
              value={value.address.complement}
              onChange={(event) => updateAddress({ complement: event.target.value })}
              disabled={disabled}
              placeholder="Torre, bloco, sala..."
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="address-neighborhood">Bairro</Label>
            <Input
              id="address-neighborhood"
              className={fieldClass}
              value={value.address.neighborhood}
              onChange={(event) => updateAddress({ neighborhood: event.target.value })}
              disabled={disabled}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-[1fr_160px_80px]">
            <div className="space-y-2">
              <Label htmlFor="address-city">Cidade *</Label>
              <Input
                id="address-city"
                autoComplete="address-level2"
                className={fieldClass}
                value={value.address.city}
                onChange={(event) => updateAddress({ city: event.target.value })}
                disabled={disabled}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="address-state">Estado</Label>
              <Input
                id="address-state"
                className={fieldClass}
                value={value.address.state}
                readOnly
                disabled={disabled}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="address-state-code">UF *</Label>
              <Input
                id="address-state-code"
                autoComplete="address-level1"
                maxLength={2}
                className={`${fieldClass} uppercase`}
                value={value.address.stateCode}
                onChange={(event) => updateAddress({ stateCode: event.target.value })}
                disabled={disabled}
              />
            </div>
          </div>

          {!disabled && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => void resolveLocation(value)}
              disabled={geocodingStatus === "loading"}
            >
              {geocodingStatus === "loading" ? (
                <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
              ) : (
                <MapPin className="mr-2 h-3.5 w-3.5" />
              )}
              {geocodingStatus === "loading" ? "Localizando..." : "Localizar endereço"}
            </Button>
          )}
        </div>
      )}

      {validationMessage && (
        <p className="text-xs text-destructive" role="alert">{validationMessage}</p>
      )}

      {showAddressFields && (
        <div
          className={`rounded-xl border p-3 ${
            locationReady
              ? "border-success/30 bg-success/10"
              : geolocation.status === "FAILED"
                ? "border-warning/30 bg-warning/10"
                : "border-border bg-secondary/20"
          }`}
          aria-live="polite"
        >
          <div className="flex items-start gap-2">
            {geocodingStatus === "loading" ? (
              <Loader2 className="mt-0.5 h-4 w-4 animate-spin text-muted-foreground" />
            ) : locationReady ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 text-success" />
            ) : geolocation.status === "FAILED" ? (
              <AlertTriangle className="mt-0.5 h-4 w-4 text-warning" />
            ) : (
              <MapPin className="mt-0.5 h-4 w-4 text-muted-foreground" />
            )}
            <div>
              <p className="text-sm font-semibold">
                {geocodingStatus === "loading"
                  ? "Determinando localização..."
                  : GEOLOCATION_STATUS_LABEL[geolocation.status]}
              </p>
              {locationReady ? (
                <>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {value.address.city} - {value.address.stateCode}
                    {geolocation.precision
                      ? ` · ${GEOLOCATION_PRECISION_LABEL[geolocation.precision]}`
                      : ""}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Este cliente será exibido no Mapa de Clientes.
                  </p>
                </>
              ) : geolocation.status === "FAILED" ? (
                <p className="mt-1 text-xs text-muted-foreground">
                  Você pode salvar normalmente e tentar localizar novamente depois.
                </p>
              ) : (
                <p className="mt-1 text-xs text-muted-foreground">
                  Complete o endereço para preparar este cliente para o mapa.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
