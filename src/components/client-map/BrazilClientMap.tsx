import { useEffect, useMemo } from "react";
import L from "leaflet";
import {
  CircleMarker,
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  Tooltip,
  useMap,
} from "react-leaflet";
import MarkerClusterGroup from "react-leaflet-cluster";
import type { Client } from "@/data/seedData";
import {
  CUSTOMER_TEMPERATURE_CONFIG,
  UNCLASSIFIED_TEMPERATURE,
  temperatureLabel,
} from "@/domain/customerTemperature";
import { LOCATION_PRECISION_LABEL } from "@/lib/brazilLocations";
import { GEOLOCATION_PRECISION_LABEL } from "@/domain/customerLocation";
import { Button } from "@/components/ui/button";
import "leaflet/dist/leaflet.css";
import "leaflet.markercluster/dist/MarkerCluster.css";
import "leaflet.markercluster/dist/MarkerCluster.Default.css";

interface BrazilClientMapProps {
  clients: Client[];
  selectedId: number | null;
  onSelect: (clientId: number) => void;
  onViewClient: (clientId: number) => void;
}

const markerIconCache = new Map<string, L.DivIcon>();

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;",
    };
    return entities[character];
  });
}

function temperatureDefinition(client: Client) {
  return client.temperatura
    ? CUSTOMER_TEMPERATURE_CONFIG[client.temperatura]
    : UNCLASSIFIED_TEMPERATURE;
}

/**
 * O ícone precisa ser estável por cliente: recriar o DivIcon substitui o elemento
 * no Leaflet e fecharia o popup aberto no clique.
 */
function markerIcon(client: Client): L.DivIcon {
  const definition = temperatureDefinition(client);
  const size = 30;
  const cacheKey = `${client.id}|${client.nome}|${client.temperatura ?? "none"}`;
  const cached = markerIconCache.get(cacheKey);
  if (cached) return cached;
  const icon = L.divIcon({
    className: "client-map-marker-wrapper",
    html: `<span class="client-map-marker" style="--marker-color:${definition.color}" role="button" aria-label="${escapeHtml(client.nome)}: ${definition.label}" title="${escapeHtml(client.nome)}">${definition.symbol}</span>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
  });
  markerIconCache.set(cacheKey, icon);
  return icon;
}

function displayPosition(client: Client): [number, number] {
  const latitude = client.latitude!;
  const longitude = client.longitude!;
  const structuredPrecision = client.localizacao?.geolocation.precision;
  if (
    client.precisaoLocalizacao === "exact" ||
    structuredPrecision === "EXACT_ADDRESS" ||
    structuredPrecision === "STREET" ||
    structuredPrecision === "POSTAL_CODE"
  ) {
    return [latitude, longitude];
  }

  const radius =
    structuredPrecision === "STATE" || client.precisaoLocalizacao === "state"
      ? 0.22
      : 0.035;
  const angle = (client.id * 137.508 * Math.PI) / 180;
  return [
    latitude + Math.sin(angle) * radius,
    longitude + Math.cos(angle) * radius,
  ];
}

function clusterIcon(cluster: L.MarkerCluster): L.DivIcon {
  const count = cluster.getChildCount();
  return L.divIcon({
    html: `<span class="client-map-cluster"><strong>${count}</strong><small>clientes</small></span>`,
    className: "client-map-cluster-wrapper",
    iconSize: L.point(54, 54),
  });
}

function MapController({
  selected,
  clients,
}: {
  selected: Client | undefined;
  clients: Client[];
}) {
  const map = useMap();

  useEffect(() => {
    window.setTimeout(() => map.invalidateSize(), 0);
  }, [map]);

  useEffect(() => {
    if (
      selected &&
      typeof selected.latitude === "number" &&
      typeof selected.longitude === "number"
    ) {
      map.flyTo(displayPosition(selected), Math.max(map.getZoom(), 9), {
        duration: 0.7,
      });
    }
  }, [selected, map]);

  useEffect(() => {
    if (selected || clients.length === 0) return;
    if (clients.length === 1) {
      map.setView(displayPosition(clients[0]), 8);
      return;
    }
    const bounds = L.latLngBounds(
      clients.map(displayPosition)
    );
    map.fitBounds(bounds, { padding: [28, 28], maxZoom: 7 });
  }, [clients, selected, map]);

  return null;
}

export function BrazilClientMap({
  clients,
  selectedId,
  onSelect,
  onViewClient,
}: BrazilClientMapProps) {
  const selected = useMemo(
    () => clients.find((client) => client.id === selectedId),
    [clients, selectedId]
  );

  return (
    <MapContainer
      center={[-14.235, -51.9253]}
      zoom={4}
      minZoom={3}
      maxZoom={18}
      maxBounds={[
        [-35.8, -76.5],
        [7.5, -30],
      ]}
      className="h-full min-h-[480px] w-full"
      zoomControl
      scrollWheelZoom
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <MapController selected={selected} clients={clients} />
      {selected && (
        <CircleMarker
          center={displayPosition(selected)}
          radius={17}
          interactive={false}
          pathOptions={{
            color: temperatureDefinition(selected).color,
            weight: 3,
            opacity: 0.9,
            fillColor: temperatureDefinition(selected).color,
            fillOpacity: 0.2,
          }}
        />
      )}
      <MarkerClusterGroup
        chunkedLoading
        showCoverageOnHover={false}
        spiderfyOnMaxZoom
        iconCreateFunction={clusterIcon}
      >
        {clients.map((client) => (
          <Marker
            key={client.id}
            position={displayPosition(client)}
            icon={markerIcon(client)}
            eventHandlers={{ click: () => onSelect(client.id) }}
          >
            <Tooltip direction="top" offset={[0, -12]} opacity={1}>
              <div className="space-y-0.5">
                <strong>{client.nome}</strong>
                <div>
                  {client.cidade}/{client.estado} · {temperatureLabel(client.temperatura)}
                </div>
                {client.csm && <div>Responsável: {client.csm}</div>}
              </div>
            </Tooltip>
            <Popup minWidth={240}>
              <div className="space-y-3 text-sm">
                <div>
                  <strong className="text-base">{client.nome}</strong>
                  {client.localizacao?.address.street && (
                    <div className="mt-1 text-xs text-slate-700">
                      {client.localizacao.address.street}
                      {client.localizacao.address.number
                        ? `, ${client.localizacao.address.number}`
                        : ""}
                    </div>
                  )}
                  <div className="text-xs text-slate-600">
                    {client.cidade} — {client.estado}
                  </div>
                </div>
                <dl className="space-y-1 text-xs">
                  <div>
                    <dt className="inline font-semibold">Temperatura: </dt>
                    <dd className="inline">{temperatureLabel(client.temperatura)}</dd>
                  </div>
                  {client.csm && (
                    <div>
                      <dt className="inline font-semibold">Responsável: </dt>
                      <dd className="inline">{client.csm}</dd>
                    </div>
                  )}
                  <div>
                    <dt className="inline font-semibold">Última atualização: </dt>
                    <dd className="inline">
                      {client.temperaturaAtualizadaEm
                        ? new Date(client.temperaturaAtualizadaEm).toLocaleDateString("pt-BR")
                        : "Não informada"}
                    </dd>
                  </div>
                  {client.precisaoLocalizacao && (
                    <div>
                      <dt className="inline font-semibold">Precisão: </dt>
                      <dd className="inline">
                        {client.localizacao?.geolocation.precision
                          ? GEOLOCATION_PRECISION_LABEL[
                              client.localizacao.geolocation.precision
                            ]
                          : LOCATION_PRECISION_LABEL[client.precisaoLocalizacao]}
                      </dd>
                    </div>
                  )}
                </dl>
                <Button
                  type="button"
                  size="sm"
                  className="w-full"
                  onClick={() => onViewClient(client.id)}
                >
                  Ver cliente
                </Button>
              </div>
            </Popup>
          </Marker>
        ))}
      </MarkerClusterGroup>
    </MapContainer>
  );
}
