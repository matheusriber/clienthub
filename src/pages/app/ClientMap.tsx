import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { MapPin, Search, Users } from "lucide-react";
import { useData } from "@/contexts/DataContext";
import {
  CUSTOMER_TEMPERATURE_CONFIG,
  CUSTOMER_TEMPERATURES,
  UNCLASSIFIED_TEMPERATURE,
  type CustomerTemperature,
} from "@/domain/customerTemperature";
import {
  clientsWithMapLocation,
  filterMapClients,
  summarizeMapClients,
  type ClientMapFilters,
} from "@/lib/clientMapData";
import { LOCATION_PRECISION_LABEL } from "@/lib/brazilLocations";
import { GEOLOCATION_PRECISION_LABEL } from "@/domain/customerLocation";
import { TemperatureBadge } from "@/components/client-map/TemperatureBadge";
import { MapErrorBoundary } from "@/components/client-map/MapErrorBoundary";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

const BrazilClientMap = lazy(() =>
  import("@/components/client-map/BrazilClientMap").then((module) => ({
    default: module.BrazilClientMap,
  }))
);

const EMPTY_FILTERS: ClientMapFilters = {
  search: "",
  temperature: "",
  state: "",
  city: "",
  csm: "",
  segment: "",
};

const selectClass =
  "h-10 rounded-lg border border-border bg-secondary/50 px-3 text-sm text-foreground outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/20";

export default function ClientMap() {
  const { clients } = useData();
  const navigate = useNavigate();
  const [filters, setFilters] = useState<ClientMapFilters>(EMPTY_FILTERS);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [showMissing, setShowMissing] = useState(false);

  const states = useMemo(
    () => [...new Set(clients.map((client) => client.estado).filter(Boolean))].sort(),
    [clients]
  );
  const cities = useMemo(
    () =>
      [
        ...new Set(
          clients
            .filter((client) => !filters.state || client.estado === filters.state)
            .map((client) => client.cidade)
            .filter(Boolean)
        ),
      ].sort((a, b) => a.localeCompare(b, "pt-BR")),
    [clients, filters.state]
  );
  const csms = useMemo(
    () =>
      [...new Set(clients.map((client) => client.csm).filter(Boolean))].sort((a, b) =>
        a.localeCompare(b, "pt-BR")
      ),
    [clients]
  );
  const segments = useMemo(
    () => [...new Set(clients.map((client) => client.segmento).filter(Boolean))].sort(),
    [clients]
  );

  const filteredClients = useMemo(
    () => filterMapClients(clients, filters),
    [clients, filters]
  );
  const mappedClients = useMemo(
    () => clientsWithMapLocation(filteredClients),
    [filteredClients]
  );
  const summary = useMemo(() => summarizeMapClients(filteredClients), [filteredClients]);
  const selected = filteredClients.find((client) => client.id === selectedId);
  const missingClients = filteredClients.filter(
    (client) => !mappedClients.some((mapped) => mapped.id === client.id)
  );

  useEffect(() => {
    if (selectedId != null && !filteredClients.some((client) => client.id === selectedId)) {
      setSelectedId(null);
    }
  }, [filteredClients, selectedId]);

  useEffect(() => {
    if (filters.search.trim() && mappedClients.length === 1) {
      setSelectedId(mappedClients[0].id);
    }
  }, [filters.search, mappedClients]);

  const updateFilter = <K extends keyof ClientMapFilters>(
    key: K,
    value: ClientMapFilters[K]
  ) => {
    setSelectedId(null);
    setFilters((current) => ({
      ...current,
      [key]: value,
      ...(key === "state" ? { city: "" } : {}),
    }));
  };

  const hasFilters = Object.values(filters).some(Boolean);

  if (clients.length === 0) {
    return (
      <div className="app-card-surface flex min-h-[420px] items-center justify-center rounded-xl p-8 text-center">
        <div className="max-w-md">
          <MapPin className="mx-auto mb-4 h-9 w-9 text-muted-foreground" />
          <h2 className="font-semibold text-foreground">Ainda não existem clientes disponíveis no mapa.</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Cadastre clientes com cidade e UF para começar a visualizar sua distribuição geográfica.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <section
        className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-4 xl:grid-cols-9"
        aria-label="Indicadores da carteira"
      >
        <SummaryCard label="Clientes" value={summary.total} icon={<Users className="h-4 w-4" />} />
        <SummaryCard
          label="No mapa"
          value={mappedClients.length}
          icon={<MapPin className="h-4 w-4" />}
          color="hsl(var(--success))"
        />
        <SummaryCard
          label="Sem localização"
          value={summary.withoutLocation}
          icon={<MapPin className="h-4 w-4" />}
          color="hsl(var(--warning))"
        />
        {[...CUSTOMER_TEMPERATURES].reverse().map((temperature) => (
          <SummaryCard
            key={temperature}
            label={CUSTOMER_TEMPERATURE_CONFIG[temperature].shortLabel}
            value={summary.byTemperature[temperature]}
            color={CUSTOMER_TEMPERATURE_CONFIG[temperature].color}
            symbol={CUSTOMER_TEMPERATURE_CONFIG[temperature].symbol}
          />
        ))}
        <SummaryCard
          label={UNCLASSIFIED_TEMPERATURE.shortLabel}
          value={summary.unclassified}
          color={UNCLASSIFIED_TEMPERATURE.color}
          symbol={UNCLASSIFIED_TEMPERATURE.symbol}
        />
      </section>

      <section className="app-card-surface rounded-xl p-3" aria-label="Filtros do mapa">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-6">
          <label className="relative sm:col-span-2">
            <span className="sr-only">Buscar cliente</span>
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" aria-hidden="true" />
            <input
              value={filters.search}
              onChange={(event) => updateFilter("search", event.target.value)}
              placeholder="Buscar cliente..."
              className="h-10 w-full rounded-lg border border-border bg-secondary/50 pl-9 pr-3 text-sm outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/20"
            />
          </label>
          <label>
            <span className="sr-only">Filtrar por temperatura</span>
            <select
              value={filters.temperature}
              onChange={(event) =>
                updateFilter(
                  "temperature",
                  event.target.value as CustomerTemperature | "UNCLASSIFIED" | ""
                )
              }
              className={`${selectClass} w-full`}
            >
              <option value="">Temperatura: Todas</option>
              {[...CUSTOMER_TEMPERATURES].reverse().map((temperature) => (
                <option key={temperature} value={temperature}>
                  {CUSTOMER_TEMPERATURE_CONFIG[temperature].label}
                </option>
              ))}
              <option value="UNCLASSIFIED">Sem classificação</option>
            </select>
          </label>
          <label>
            <span className="sr-only">Filtrar por estado</span>
            <select
              value={filters.state}
              onChange={(event) => updateFilter("state", event.target.value)}
              className={`${selectClass} w-full`}
            >
              <option value="">UF: Todas</option>
              {states.map((state) => (
                <option key={state} value={state}>{state}</option>
              ))}
            </select>
          </label>
          <label>
            <span className="sr-only">Filtrar por cidade</span>
            <select
              value={filters.city}
              onChange={(event) => updateFilter("city", event.target.value)}
              className={`${selectClass} w-full`}
            >
              <option value="">Cidade: Todas</option>
              {cities.map((city) => (
                <option key={city} value={city}>{city}</option>
              ))}
            </select>
          </label>
          <label>
            <span className="sr-only">Filtrar por responsável</span>
            <select
              value={filters.csm}
              onChange={(event) => updateFilter("csm", event.target.value)}
              className={`${selectClass} w-full`}
            >
              <option value="">CSM: Todos</option>
              {csms.map((csm) => (
                <option key={csm} value={csm}>{csm}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <label>
              <span className="sr-only">Filtrar por segmento</span>
              <select
                value={filters.segment}
                onChange={(event) => updateFilter("segment", event.target.value)}
                className={selectClass}
              >
                <option value="">Segmento: Todos</option>
                {segments.map((segment) => (
                  <option key={segment} value={segment}>
                    {segment.charAt(0).toUpperCase() + segment.slice(1)}
                  </option>
                ))}
              </select>
            </label>
            {hasFilters && (
              <Button type="button" variant="ghost" size="sm" onClick={() => setFilters(EMPTY_FILTERS)}>
                Limpar filtros
              </Button>
            )}
          </div>
          <button
            type="button"
            className="text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            onClick={() => setShowMissing((current) => !current)}
          >
            {summary.withoutLocation} cliente(s) precisam de localização · Ver clientes
          </button>
        </div>
      </section>

      {showMissing && (
        <section className="app-card-surface rounded-xl p-4" aria-label="Clientes sem localização">
          <h2 className="text-sm font-semibold">Clientes sem localização</h2>
          {missingClients.length === 0 ? (
            <p className="mt-2 text-xs text-muted-foreground">Nenhum cliente nos filtros atuais.</p>
          ) : (
            <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {missingClients.map((client) => (
                <li key={client.id} className="rounded-lg border border-border/60 p-3 text-sm">
                  <strong>{client.nome}</strong>
                  <div className="text-xs text-muted-foreground">
                    {client.cidade || "Cidade não informada"}/{client.estado || "UF"}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {filteredClients.length === 0 ? (
        <div className="app-card-surface flex min-h-[420px] items-center justify-center rounded-xl p-8 text-center">
          <div>
            <Search className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
            <p className="font-semibold">Nenhum cliente encontrado com os filtros selecionados.</p>
            <Button className="mt-4" variant="secondary" onClick={() => setFilters(EMPTY_FILTERS)}>
              Limpar filtros
            </Button>
          </div>
        </div>
      ) : mappedClients.length === 0 ? (
        <div className="app-card-surface flex min-h-[420px] items-center justify-center rounded-xl p-8 text-center">
          <div className="max-w-md">
            <MapPin className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
            <p className="font-semibold">Ainda não existem clientes disponíveis no mapa.</p>
            <p className="mt-2 text-sm text-muted-foreground">
              Adicione informações de localização aos clientes para começar a visualizar sua distribuição geográfica.
            </p>
          </div>
        </div>
      ) : (
        <div className="grid min-h-[560px] overflow-hidden rounded-xl border border-border bg-card lg:h-[calc(100vh-22rem)] lg:min-h-[520px] lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="relative min-h-[480px] overflow-hidden">
            <MapErrorBoundary>
              <Suspense fallback={<MapSkeleton />}>
                <BrazilClientMap
                  clients={mappedClients}
                  selectedId={selectedId}
                  onSelect={setSelectedId}
                  onViewClient={(clientId) => navigate(`/app/radar?client=${clientId}`)}
                />
              </Suspense>
            </MapErrorBoundary>
            <MapLegend />
          </div>
          <aside className="max-h-[560px] overflow-y-auto border-t border-border bg-card/95 p-3 lg:max-h-none lg:border-l lg:border-t-0">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold">Clientes no mapa</h2>
              <span className="text-xs text-muted-foreground">{mappedClients.length}</span>
            </div>
            <div className="space-y-2">
              {mappedClients.map((client) => (
                <button
                  key={client.id}
                  type="button"
                  onClick={() => setSelectedId(client.id)}
                  className={`w-full rounded-lg border p-3 text-left transition-colors ${
                    selectedId === client.id
                      ? "border-primary/60 bg-primary/10"
                      : "border-border/60 bg-secondary/20 hover:bg-secondary/45"
                  }`}
                  aria-pressed={selectedId === client.id}
                >
                  <div className="truncate text-sm font-semibold">{client.nome}</div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    {client.cidade}/{client.estado}
                  </div>
                  <div className="mt-2">
                    <TemperatureBadge temperature={client.temperatura} compact />
                  </div>
                  {client.precisaoLocalizacao && (
                    <div className="mt-2 text-[10px] text-muted-foreground">
                      {client.localizacao?.geolocation.precision
                        ? GEOLOCATION_PRECISION_LABEL[
                            client.localizacao.geolocation.precision
                          ]
                        : LOCATION_PRECISION_LABEL[client.precisaoLocalizacao]}
                    </div>
                  )}
                </button>
              ))}
            </div>
          </aside>
        </div>
      )}

      {selected && (
        <p className="sr-only" aria-live="polite">
          Cliente selecionado: {selected.nome}
        </p>
      )}
    </div>
  );
}

function SummaryCard({
  label,
  value,
  color,
  symbol,
  icon,
}: {
  label: string;
  value: number;
  color?: string;
  symbol?: string;
  icon?: React.ReactNode;
}) {
  return (
    <div className="app-card-surface flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 xl:flex-col xl:items-start">
      <div className="flex min-w-0 items-center gap-1.5 text-[11px] text-muted-foreground">
        <span className="shrink-0" style={{ color }} aria-hidden="true">
          {symbol ?? icon}
        </span>
        <span className="truncate" title={label}>{label}</span>
      </div>
      <div className="shrink-0 text-xl font-bold tabular-nums xl:mt-1">{value}</div>
    </div>
  );
}

function MapSkeleton() {
  return (
    <div className="min-h-[480px] space-y-3 bg-secondary/20 p-5" aria-label="Carregando mapa">
      <Skeleton className="h-10 w-56" />
      <Skeleton className="h-[410px] w-full rounded-xl" />
    </div>
  );
}

function MapLegend() {
  return (
    <div className="absolute bottom-5 left-3 z-[500] rounded-lg border border-border bg-card/95 p-3 shadow-xl backdrop-blur">
      <div className="mb-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
        Temperatura
      </div>
      <ul className="space-y-1.5">
        {[...CUSTOMER_TEMPERATURES].reverse().map((temperature) => {
          const definition = CUSTOMER_TEMPERATURE_CONFIG[temperature];
          return (
            <li key={temperature} className="flex items-center gap-2 text-[11px]">
              <span style={{ color: definition.color }} aria-hidden="true">{definition.symbol}</span>
              {definition.label}
            </li>
          );
        })}
        <li className="flex items-center gap-2 text-[11px]">
          <span style={{ color: UNCLASSIFIED_TEMPERATURE.color }} aria-hidden="true">
            {UNCLASSIFIED_TEMPERATURE.symbol}
          </span>
          {UNCLASSIFIED_TEMPERATURE.label}
        </li>
      </ul>
    </div>
  );
}
