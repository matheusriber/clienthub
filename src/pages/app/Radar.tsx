import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useData } from "@/contexts/DataContext";
import {
  calcHealth,
  fmtMRR,
  fmtDate,
  statusFromContactStars,
  contactStatusLabel,
  newContactHistoricoId,
} from "@/data/seedData";
import type { Client, ContactHistoricoEntry } from "@/data/seedData";
import {
  CUSTOMER_TEMPERATURE_CONFIG,
  CUSTOMER_TEMPERATURES,
  type CustomerTemperature,
} from "@/domain/customerTemperature";
import { TemperatureBadge } from "@/components/client-map/TemperatureBadge";
import {
  emptyCustomerLocation,
  type CustomerLocation,
} from "@/domain/customerLocation";
import { AddressForm } from "@/components/address/AddressForm";
import { addressService } from "@/services/location/addressService";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";

const healthIcons: Record<string, string> = { green: "🏢", yellow: "⚠️", red: "🚨" };
const healthColors: Record<string, { bg: string; text: string; dot: string; iconBg: string; border: string }> = {
  green: {
    bg: "hsl(var(--success) / 0.15)",
    text: "hsl(var(--success))",
    dot: "hsl(var(--success))",
    iconBg: "hsl(var(--success) / 0.12)",
    border: "border-border",
  },
  yellow: {
    bg: "hsl(var(--warning) / 0.15)",
    text: "hsl(var(--warning))",
    dot: "hsl(var(--warning))",
    iconBg: "hsl(var(--warning) / 0.12)",
    border: "border-warning/30",
  },
  red: {
    bg: "hsl(var(--danger) / 0.15)",
    text: "hsl(var(--danger))",
    dot: "hsl(var(--danger))",
    iconBg: "hsl(var(--danger) / 0.12)",
    border: "border-danger/30",
  },
};

const filters = [
  { val: "all", label: "Todos" },
  { val: "red", label: "Em Risco" },
  { val: "yellow", label: "Atenção" },
  { val: "green", label: "Saudável" },
] as const;

function StarsRow({
  value,
  onPick,
  readOnly,
  compact,
}: {
  value: number;
  onPick?: (n: number) => void;
  readOnly?: boolean;
  compact?: boolean;
}) {
  const v = Math.min(10, Math.max(1, Math.round(value)));
  const sz = compact ? "text-[13px]" : "text-[18px]";
  return (
    <div className="flex flex-wrap gap-0.5" role={readOnly ? undefined : "radiogroup"} aria-label="Avaliação de 1 a 10">
      {Array.from({ length: 10 }, (_, i) => {
        const n = i + 1;
        const active = n <= v;
        return (
          <button
            key={i}
            type="button"
            disabled={readOnly}
            onClick={() => onPick?.(n)}
            className={`select-none ${sz} leading-none transition-opacity ${
              active ? "text-amber-400 drop-shadow-[0_0_6px_hsl(38_95%_55%/0.35)]" : "text-muted-foreground/25"
            } ${readOnly ? "cursor-default" : "cursor-pointer hover:opacity-90"}`}
            aria-label={`${n} de 10`}
            aria-pressed={active}
          >
            ★
          </button>
        );
      })}
    </div>
  );
}

function formatRegistrado(iso: string) {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
  } catch {
    return iso;
  }
}

const Radar = () => {
  const {
    clients,
    setClients,
    can,
    updateClientTemperature,
    updateClientAddress,
  } = useData();
  const canEditContact = can("clients.edit");
  const canEditRadar = can("radar.edit");
  const [searchParams, setSearchParams] = useSearchParams();
  const [filter, setFilter] = useState<string>("all");
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const [draftContato, setDraftContato] = useState("");
  const [draftResumo, setDraftResumo] = useState("");
  const [draftStars, setDraftStars] = useState(5);
  const [draftTemperature, setDraftTemperature] = useState<CustomerTemperature | "">("");
  const [temperatureNote, setTemperatureNote] = useState("");
  const [temperatureError, setTemperatureError] = useState<string | null>(null);
  const [draftLocation, setDraftLocation] = useState<CustomerLocation>(
    emptyCustomerLocation()
  );
  const [locationError, setLocationError] = useState<string | null>(null);
  const [savingLocation, setSavingLocation] = useState(false);
  const locationSaveController = useRef<AbortController | null>(null);
  const initializedClientId = useRef<number | null>(null);

  const selected = selectedId != null ? clients.find((c) => c.id === selectedId) : undefined;

  useEffect(() => {
    const clientId = Number(searchParams.get("client"));
    if (Number.isInteger(clientId) && clients.some((client) => client.id === clientId)) {
      setSelectedId(clientId);
    }
  }, [searchParams, clients]);

  useEffect(() => {
    if (!selected) {
      initializedClientId.current = null;
      return;
    }
    if (initializedClientId.current === selected.id) return;
    initializedClientId.current = selected.id;
    setDraftContato(selected.contato);
    setDraftResumo(selected.resumoUltimoContato);
    setDraftStars(selected.avaliacaoRelacao);
    setDraftTemperature(selected.temperatura ?? "");
    setTemperatureNote("");
    setTemperatureError(null);
    setDraftLocation(selected.localizacao ?? emptyCustomerLocation());
    setLocationError(null);
    setSavingLocation(false);
  }, [selected]);

  const closeDetails = useCallback(() => {
    locationSaveController.current?.abort();
    setSelectedId(null);
    if (searchParams.has("client")) setSearchParams({}, { replace: true });
  }, [searchParams, setSearchParams]);

  const saveTemperature = useCallback(() => {
    if (!selected || !draftTemperature) {
      setTemperatureError("Selecione uma temperatura.");
      return;
    }
    const result = updateClientTemperature(selected.id, draftTemperature, temperatureNote);
    if (result !== "ok") {
      setTemperatureError(
        result === "forbidden"
          ? "Você não possui permissão para alterar a temperatura."
          : "Não foi possível atualizar a temperatura."
      );
      return;
    }
    setTemperatureNote("");
    setTemperatureError(null);
  }, [selected, draftTemperature, temperatureNote, updateClientTemperature]);

  const saveLocation = useCallback(async () => {
    if (!selected) return;
    setSavingLocation(true);
    setLocationError(null);
    locationSaveController.current?.abort();
    const controller = new AbortController();
    locationSaveController.current = controller;
    let location = draftLocation;
    try {
      if (location.geolocation.status === "PENDING") {
        const postalFallback = location.postalCodeCoordinates
          ? {
              address: {
                postalCode: location.address.postalCode,
                street: location.address.street,
                neighborhood: location.address.neighborhood,
                city: location.address.city,
                state: location.address.state,
                stateCode: location.address.stateCode,
              },
              ...location.postalCodeCoordinates,
            }
          : null;
        location = {
          address: location.address,
          geolocation: await addressService.resolveAddress(
            location.address,
            postalFallback,
            controller.signal
          ),
          postalCodeCoordinates: location.postalCodeCoordinates,
        };
      }
      if (controller.signal.aborted) return;
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setLocationError("Não foi possível localizar o endereço. Tente novamente.");
      return;
    } finally {
      if (!controller.signal.aborted) setSavingLocation(false);
    }
    setDraftLocation(location);
    const result = updateClientAddress(selected.id, location);
    if (result !== "ok") {
      setLocationError(
        result === "forbidden"
          ? "Você não possui permissão para alterar a localização."
          : "Revise os campos obrigatórios do endereço."
      );
      return;
    }
    setLocationError(null);
  }, [selected, draftLocation, updateClientAddress]);

  const saveContact = useCallback(() => {
    if (!selected || !canEditContact) return;
    const stars = Math.min(10, Math.max(1, Math.round(draftStars)));
    const data = draftContato.trim() || selected.contato;
    const resumo = draftResumo.trim();
    const entry: ContactHistoricoEntry = {
      id: newContactHistoricoId(),
      data,
      estrelas: stars,
      resumo,
      registradoEm: new Date().toISOString(),
    };
    setClients((prev) =>
      prev.map((c) => {
        if (c.id !== selected.id) return c;
        const prevList = c.historicoContatos ?? [];
        const last = prevList[prevList.length - 1];
        const duplicate =
          last &&
          last.data === entry.data &&
          last.estrelas === entry.estrelas &&
          last.resumo === entry.resumo;
        const historicoContatos = duplicate ? prevList : [...prevList, entry];
        const next: Client = {
          ...c,
          contato: data,
          resumoUltimoContato: resumo,
          avaliacaoRelacao: stars,
          historicoContatos,
        };
        next.saude = calcHealth(next);
        return next;
      })
    );
    closeDetails();
  }, [selected, canEditContact, draftContato, draftResumo, draftStars, setClients, closeDetails]);

  const filtered =
    filter === "all" ? clients : clients.filter((c) => statusFromContactStars(c.avaliacaoRelacao) === filter);

  return (
    <div>
      <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="text-base font-bold text-foreground">Radar de Saúde</div>
          <div className="text-xs text-muted-foreground">{filtered.length} clientes · filtro pela avaliação do último contacto</div>
        </div>
        <div className="flex flex-wrap gap-2">
          {filters.map((f) => (
            <button
              key={f.val}
              type="button"
              onClick={() => setFilter(f.val)}
              className={`rounded-lg border px-3.5 py-2 text-xs font-semibold transition-all ${
                filter === f.val
                  ? "border-primary bg-primary text-primary-foreground shadow-[0_2px_16px_hsl(var(--glow-primary)/0.2)]"
                  : "border-border bg-transparent text-muted-foreground hover:border-border hover:bg-secondary/50 hover:text-foreground"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mb-5 rounded-xl border border-border/80 bg-secondary/20 px-4 py-3 text-[12px] text-muted-foreground">
        <span className="font-semibold text-foreground">Legenda:</span>{" "}
        <span className="text-success">8–10</span> estrelas = Saudável · <span className="text-warning">5–7</span> = Atenção ·{" "}
        <span className="text-danger">1–4</span> = Em risco. Os cartões mostram apenas o estado; as estrelas e o histórico
        ficam no painel ao clicar.
      </div>

      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {filtered.map((c) => {
          const st = statusFromContactStars(c.avaliacaoRelacao);
          const hc = healthColors[st];
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => setSelectedId(c.id)}
              className={`app-card-surface relative w-full cursor-pointer overflow-hidden rounded-xl border p-4 text-left transition-all hover:-translate-y-0.5 hover:ring-1 hover:ring-primary/25 ${hc.border}`}
            >
              <div
                className="mx-auto mb-2.5 flex h-11 w-11 items-center justify-center rounded-xl text-lg"
                style={{ background: hc.iconBg }}
              >
                {healthIcons[st]}
              </div>
              <div className="mb-1 truncate text-center text-[13px] font-bold text-foreground">{c.nome}</div>
              <div className="text-center text-[11px] font-medium text-muted-foreground">{fmtMRR(c.mrr)}/mês</div>
              <div className="mt-2 flex justify-center">
                <span
                  className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold"
                  style={{ background: hc.bg, color: hc.text }}
                >
                  <span className="h-[6px] w-[6px] rounded-full" style={{ background: hc.dot }} />
                  {contactStatusLabel[st]}
                </span>
              </div>
              <div className="mt-2 flex justify-center">
                <TemperatureBadge temperature={c.temperatura} compact />
              </div>
              <div className="mt-2 truncate text-center text-[10px] text-muted-foreground">
                Último contacto: {c.contato ? fmtDate(c.contato) : "—"}
              </div>
            </button>
          );
        })}
      </div>

      <Sheet open={selectedId != null} onOpenChange={(open) => !open && closeDetails()}>
        <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
          {selected && (
            <>
              <SheetHeader>
                <SheetTitle className="pr-8">{selected.nome}</SheetTitle>
                <SheetDescription>
                  Estado do radar pela última avaliação (8–10 saudável, 5–7 atenção, 1–4 risco). Cada guardar cria uma
                  entrada no histórico.
                </SheetDescription>
              </SheetHeader>

              <div className="mt-6 space-y-5">
                <div>
                  <div className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Estado atual</div>
                  {(() => {
                    const st = statusFromContactStars(selected.avaliacaoRelacao);
                    const hc = healthColors[st];
                    return (
                      <span
                        className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold"
                        style={{ background: hc.bg, color: hc.text }}
                      >
                        <span className="text-lg">{healthIcons[st]}</span>
                        {contactStatusLabel[st]}
                      </span>
                    );
                  })()}
                </div>

                <div className="rounded-xl border border-border/60 bg-secondary/15 p-4">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                        Temperatura do cliente
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Classificação comercial, independente da saúde operacional.
                      </p>
                    </div>
                    <TemperatureBadge temperature={selected.temperatura} />
                  </div>

                  {canEditRadar ? (
                    <div className="space-y-3">
                      <div>
                        <Label htmlFor="radar-temperatura">Temperatura</Label>
                        <select
                          id="radar-temperatura"
                          value={draftTemperature}
                          onChange={(event) =>
                            setDraftTemperature(event.target.value as CustomerTemperature | "")
                          }
                          className="mt-1.5 flex h-10 w-full rounded-md border border-input bg-secondary/50 px-3 py-2 text-sm"
                        >
                          <option value="">Selecione...</option>
                          {[...CUSTOMER_TEMPERATURES].reverse().map((temperature) => (
                            <option key={temperature} value={temperature}>
                              {CUSTOMER_TEMPERATURE_CONFIG[temperature].label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <Label htmlFor="radar-temperature-note">Observação da temperatura</Label>
                        <Textarea
                          id="radar-temperature-note"
                          rows={3}
                          maxLength={500}
                          value={temperatureNote}
                          onChange={(event) => setTemperatureNote(event.target.value)}
                          className="mt-1.5 resize-y bg-secondary/40"
                          placeholder="Ex.: cliente demonstrou interesse na expansão do contrato."
                        />
                      </div>
                      {temperatureError && (
                        <p className="text-xs text-destructive" role="alert">{temperatureError}</p>
                      )}
                      <Button
                        type="button"
                        size="sm"
                        onClick={saveTemperature}
                        disabled={!draftTemperature}
                      >
                        Guardar temperatura
                      </Button>
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      Seu perfil possui acesso somente para visualização.
                    </p>
                  )}

                  {(selected.historicoTemperatura?.length ?? 0) > 0 && (
                    <div className="mt-4 border-t border-border/60 pt-3">
                      <div className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                        Histórico de temperatura
                      </div>
                      <ul className="max-h-48 space-y-2 overflow-y-auto pr-1">
                        {[...(selected.historicoTemperatura ?? [])].reverse().map((entry) => (
                          <li key={entry.id} className="rounded-lg border border-border/50 bg-card/40 p-2.5 text-xs">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <TemperatureBadge temperature={entry.previousTemperature} compact />
                              <span className="text-muted-foreground" aria-hidden="true">→</span>
                              <TemperatureBadge temperature={entry.temperature} compact />
                            </div>
                            {entry.note && (
                              <p className="mt-2 leading-relaxed text-muted-foreground">{entry.note}</p>
                            )}
                            <p className="mt-2 text-[10px] text-muted-foreground">
                              {entry.changedByName} · {formatRegistrado(entry.createdAt)}
                            </p>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-border/60 bg-secondary/15 p-4">
                  <div className="mb-3">
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                      Localização do cliente
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Alterações no endereço invalidam a posição anterior e geram uma nova localização.
                    </p>
                  </div>
                  <AddressForm
                    value={draftLocation}
                    onChange={setDraftLocation}
                    disabled={!canEditContact}
                  />
                  {canEditContact && (
                    <div className="mt-3 border-t border-border/60 pt-3">
                      {locationError && (
                        <p className="mb-2 text-xs text-destructive" role="alert">{locationError}</p>
                      )}
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => void saveLocation()}
                        disabled={savingLocation}
                      >
                        {savingLocation ? "Preparando localização..." : "Guardar endereço"}
                      </Button>
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-border/60 bg-secondary/15 px-3 py-3">
                  <div className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    Histórico de contactos
                  </div>
                  {selected.historicoContatos.length === 0 ? (
                    <p className="text-xs text-muted-foreground">Ainda não há registos guardados.</p>
                  ) : (
                    <ul className="max-h-[min(40vh,280px)] space-y-3 overflow-y-auto pr-1">
                      {[...selected.historicoContatos].reverse().map((h) => (
                        <li key={h.id} className="rounded-lg border border-border/50 bg-card/40 p-3 text-sm">
                          <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-foreground">{fmtDate(h.data)}</span>
                            <span className="font-mono text-[11px] text-amber-400">{h.estrelas}/10</span>
                          </div>
                          <StarsRow value={h.estrelas} readOnly compact />
                          {h.resumo.trim() ? (
                            <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">{h.resumo}</p>
                          ) : (
                            <p className="mt-2 text-xs italic text-muted-foreground">Sem texto de resumo.</p>
                          )}
                          <p className="mt-2 text-[10px] text-muted-foreground/80">Guardado em {formatRegistrado(h.registradoEm)}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="border-t border-border pt-4">
                  <div className="mb-3 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    {canEditContact ? "Registar contacto (estrelas visíveis aqui)" : "Último registo (só leitura)"}
                  </div>
                  <div className="mb-3">
                    <div className="mb-2 text-[11px] font-medium text-muted-foreground">Avaliação (1 a 10)</div>
                    <StarsRow
                      value={canEditContact ? draftStars : selected.avaliacaoRelacao}
                      readOnly={!canEditContact}
                      onPick={canEditContact ? setDraftStars : undefined}
                    />
                  </div>
                </div>

                <div>
                  <Label htmlFor="radar-contato">Data do contacto</Label>
                  <Input
                    id="radar-contato"
                    type="date"
                    className="mt-1.5 bg-secondary/40"
                    value={canEditContact ? draftContato : selected.contato}
                    readOnly={!canEditContact}
                    onChange={(e) => setDraftContato(e.target.value)}
                  />
                </div>

                <div>
                  <Label htmlFor="radar-resumo">Resumo do último contacto</Label>
                  <Textarea
                    id="radar-resumo"
                    rows={5}
                    className="mt-1.5 resize-y bg-secondary/40"
                    placeholder="Ex.: reunião com o síndico, temas tratados, próximos passos…"
                    value={canEditContact ? draftResumo : selected.resumoUltimoContato}
                    readOnly={!canEditContact}
                    onChange={(e) => setDraftResumo(e.target.value)}
                  />
                  {!selected.resumoUltimoContato.trim() && !canEditContact && (
                    <p className="mt-1 text-xs text-muted-foreground">Sem resumo registado.</p>
                  )}
                </div>

                {canEditContact ? (
                  <div className="flex gap-2 border-t border-border pt-4">
                    <Button type="button" className="flex-1" onClick={saveContact}>
                      Guardar
                    </Button>
                    <Button type="button" variant="secondary" onClick={closeDetails}>
                      Fechar
                    </Button>
                  </div>
                ) : (
                  <div className="border-t border-border pt-4">
                    <Button type="button" variant="secondary" className="w-full" onClick={closeDetails}>
                      Fechar
                    </Button>
                  </div>
                )}
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
};

export default Radar;
