import { useCallback, useMemo, useRef, useState } from "react";
import type { ColDef, ICellRendererParams } from "ag-grid-community";
import { AgGridReact } from "ag-grid-react";
import { useData } from "@/contexts/DataContext";
import type { Client } from "@/data/seedData";
import {
  calcHealth,
  fmtMRR,
  fmtDate,
  nextId,
  newContactHistoricoId,
  newTemperatureHistoryId,
} from "@/data/seedData";
import {
  CUSTOMER_TEMPERATURE_CONFIG,
  CUSTOMER_TEMPERATURES,
  type CustomerTemperature,
} from "@/domain/customerTemperature";
import {
  emptyCustomerLocation,
  validateCustomerAddress,
  type CustomerLocation,
} from "@/domain/customerLocation";
import { addressService } from "@/services/location/addressService";
import { Search, Plus } from "lucide-react";
import { AG_GRID_THEME_LEGACY } from "@/lib/agGridTheme";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { TemperatureBadge } from "@/components/client-map/TemperatureBadge";
import { AddressForm } from "@/components/address/AddressForm";

const healthLabel: Record<string, string> = { green: "Saudável", yellow: "Atenção", red: "Em Risco" };
const healthColors: Record<string, { bg: string; text: string; dot: string }> = {
  green: { bg: "hsl(var(--success) / 0.15)", text: "hsl(var(--success))", dot: "hsl(var(--success))" },
  yellow: { bg: "hsl(var(--warning) / 0.15)", text: "hsl(var(--warning))", dot: "hsl(var(--warning))" },
  red: { bg: "hsl(var(--danger) / 0.15)", text: "hsl(var(--danger))", dot: "hsl(var(--danger))" },
};

const HealthBadge = ({ health }: { health: string }) => {
  const c = healthColors[health] || healthColors.green;
  return (
    <span
      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold"
      style={{ background: c.bg, color: c.text }}
    >
      <span className="h-[7px] w-[7px] flex-shrink-0 rounded-full" style={{ background: c.dot }} />
      {healthLabel[health]}
    </span>
  );
};

const NpsPill = ({ nps }: { nps: number }) => {
  const cls =
    nps >= 70
      ? { bg: "hsl(var(--success) / 0.15)", color: "hsl(var(--success))" }
      : nps >= 50
        ? { bg: "hsl(var(--warning) / 0.15)", color: "hsl(var(--warning))" }
        : { bg: "hsl(var(--danger) / 0.15)", color: "hsl(var(--danger))" };
  return (
    <span className="inline-block rounded-md px-2.5 py-0.5 font-mono text-xs font-bold" style={{ background: cls.bg, color: cls.color }}>
      {nps}
    </span>
  );
};

const ProgressBar = ({ value }: { value: number }) => (
  <div className="flex items-center gap-1.5">
    <span className="min-w-[28px] text-[11px] text-muted-foreground">{value}%</span>
    <div className="h-1.5 min-w-[60px] overflow-hidden rounded-full bg-muted">
      <div className="h-full rounded-full bg-primary" style={{ width: `${value}%` }} />
    </div>
  </div>
);

const inputClass =
  "rounded-lg border border-border bg-secondary/50 py-2.5 pl-9 pr-3.5 text-sm text-foreground outline-none transition-all placeholder:text-muted-foreground focus:border-primary/50 focus:ring-2 focus:ring-primary/20";

const selectClass =
  "cursor-pointer rounded-lg border border-border bg-secondary/50 py-2.5 px-3.5 text-sm text-foreground outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/20";

type ClientForm = {
  nome: string;
  tipoCadastro: "empresa" | "condominio";
  localizacao: CustomerLocation;
  segmento: string;
  unidades: string;
  mrr: string;
  nps: string;
  uso: string;
  csm: string;
  email: string;
  telefone: string;
  cnpj: string;
  contato: string;
  obs: string;
  desde: string;
  avaliacaoRelacao: string;
  resumoUltimoContato: string;
  temperatura: CustomerTemperature | "";
  observacaoTemperatura: string;
};

function emptyForm(): ClientForm {
  const today = new Date().toISOString().slice(0, 10);
  return {
    nome: "",
    tipoCadastro: "condominio",
    localizacao: emptyCustomerLocation(),
    segmento: "residencial",
    unidades: "",
    mrr: "",
    nps: "50",
    uso: "50",
    csm: "",
    email: "",
    telefone: "",
    cnpj: "",
    contato: "",
    obs: "",
    desde: today,
    avaliacaoRelacao: "7",
    resumoUltimoContato: "",
    temperatura: "",
    observacaoTemperatura: "",
  };
}

const Clients = () => {
  const { clients, setClients, canMutateWorkspace, currentUser } = useData();
  const [search, setSearch] = useState("");
  const [filterHealth, setFilterHealth] = useState("");
  const [filterSegment, setFilterSegment] = useState("");
  const [sheetOpen, setSheetOpen] = useState(false);
  const [form, setForm] = useState<ClientForm>(() => emptyForm());
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const saveController = useRef<AbortController | null>(null);

  const deleteClient = useCallback(
    (id: number) => setClients((prev) => prev.filter((c) => c.id !== id)),
    [setClients]
  );

  const openNew = useCallback(() => {
    saveController.current?.abort();
    setForm(emptyForm());
    setFormError(null);
    setSheetOpen(true);
  }, []);

  const closeNew = useCallback(() => {
    saveController.current?.abort();
    saveController.current = null;
    setSaving(false);
    setSheetOpen(false);
  }, []);

  const submitNew = useCallback(async () => {
    if (!canMutateWorkspace) {
      setFormError("Você não possui permissão para criar clientes.");
      return;
    }
    const nome = form.nome.trim();
    if (nome.length < 2) {
      setFormError("Informe o nome do cliente.");
      return;
    }
    const addressErrors = validateCustomerAddress(form.localizacao.address);
    if (addressErrors.length > 0) {
      setFormError(addressErrors[0]);
      return;
    }
    setSaving(true);
    saveController.current?.abort();
    const controller = new AbortController();
    saveController.current = controller;
    let localizacao = form.localizacao;
    try {
      if (localizacao.geolocation.status === "PENDING") {
        const postalFallback = localizacao.postalCodeCoordinates
          ? {
              address: {
                postalCode: localizacao.address.postalCode,
                street: localizacao.address.street,
                neighborhood: localizacao.address.neighborhood,
                city: localizacao.address.city,
                state: localizacao.address.state,
                stateCode: localizacao.address.stateCode,
              },
              ...localizacao.postalCodeCoordinates,
            }
          : null;
        localizacao = {
          address: localizacao.address,
          geolocation: await addressService.resolveAddress(
            localizacao.address,
            postalFallback,
            controller.signal
          ),
          postalCodeCoordinates: localizacao.postalCodeCoordinates,
        };
      }
      if (controller.signal.aborted) return;
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setFormError(
        "Não foi possível preparar a localização agora. Tente novamente ou salve após usar o preenchimento manual."
      );
      setSaving(false);
      return;
    }
    setFormError(null);
    setClients((prev) => {
      const id = nextId(prev);
      const unidades = Math.max(0, Number(String(form.unidades).replace(/\D/g, "")) || 0);
      const mrrClean = String(form.mrr).replace(/\./g, "").replace(",", ".");
      const mrr = Math.max(0, Number(mrrClean) || 0);
      const nps = Math.min(100, Math.max(0, Number(form.nps) || 0));
      const uso = Math.min(100, Math.max(0, Number(form.uso) || 0));
      const stars = Math.min(10, Math.max(1, Math.round(Number(form.avaliacaoRelacao) || 7)));
      const today = new Date().toISOString().slice(0, 10);
      const dataContato = form.contato.trim() || today;
      const resumoC = form.resumoUltimoContato.trim();
      const createdAt = new Date().toISOString();
      const temperatura = form.temperatura || null;
      const historicoContatos =
        resumoC || form.contato.trim()
          ? [
              {
                id: newContactHistoricoId(),
                data: dataContato,
                estrelas: stars,
                resumo: resumoC,
                registradoEm: new Date().toISOString(),
              },
            ]
          : [];
      const row: Client = {
        id,
        nome,
        tipoCadastro: form.tipoCadastro,
        cidade: localizacao.address.city,
        estado: localizacao.address.stateCode,
        segmento: form.segmento,
        unidades,
        mrr,
        nps,
        uso,
        saude: "green",
        csm: form.csm.trim(),
        email: form.email.trim(),
        telefone: form.telefone.trim(),
        cnpj: form.cnpj.trim(),
        contato: dataContato,
        obs: form.obs.trim(),
        desde: form.desde || today,
        avaliacaoRelacao: stars,
        resumoUltimoContato: resumoC,
        historicoContatos,
        temperatura,
        temperaturaAtualizadaEm: temperatura ? createdAt : null,
        temperaturaAtualizadaPor: temperatura ? currentUser?.nome ?? null : null,
        historicoTemperatura: temperatura
          ? [
              {
                id: newTemperatureHistoryId(),
                previousTemperature: null,
                temperature: temperatura,
                note: form.observacaoTemperatura.trim().slice(0, 500),
                changedById: currentUser?.id ?? null,
                changedByName: currentUser?.nome ?? "Usuário",
                createdAt,
              },
            ]
          : [],
        latitude: localizacao.geolocation.latitude,
        longitude: localizacao.geolocation.longitude,
        precisaoLocalizacao:
          localizacao.geolocation.precision === "EXACT_ADDRESS"
            ? "exact"
            : localizacao.geolocation.precision === "STATE"
              ? "state"
              : localizacao.geolocation.latitude != null
                ? "city"
                : null,
        localizacaoAtualizadaEm: localizacao.geolocation.geocodedAt,
        localizacao,
      };
      row.saude = calcHealth(row);
      return [...prev, row];
    });
    saveController.current = null;
    setSheetOpen(false);
    setForm(emptyForm());
    setSaving(false);
  }, [form, setClients, currentUser, canMutateWorkspace]);

  const filtered = clients.filter((c) => {
    if (
      search &&
      !c.nome.toLowerCase().includes(search.toLowerCase()) &&
      !c.cidade.toLowerCase().includes(search.toLowerCase()) &&
      !c.csm.toLowerCase().includes(search.toLowerCase())
    )
      return false;
    if (filterHealth && calcHealth(c) !== filterHealth) return false;
    if (filterSegment && c.segmento !== filterSegment) return false;
    return true;
  });

  const columnDefs = useMemo<ColDef<Client>[]>(
    () => {
      const base: ColDef<Client>[] = [
        { field: "nome", headerName: "Cliente", minWidth: 160, flex: 1.2, pinned: "left" },
        {
          colId: "cidade",
          headerName: "Cidade",
          valueGetter: (p) => `${p.data?.cidade}/${p.data?.estado}`,
          minWidth: 130,
          flex: 1,
        },
        {
          field: "segmento",
          headerName: "Segmento",
          minWidth: 110,
          cellClass: "capitalize",
        },
        { field: "unidades", headerName: "Unid.", width: 88 },
        {
          field: "mrr",
          headerName: "MRR",
          minWidth: 110,
          valueFormatter: (p) => fmtMRR(p.value as number),
        },
        {
          colId: "saude",
          headerName: "Saúde",
          minWidth: 130,
          valueGetter: (p) => calcHealth(p.data!),
          cellRenderer: (p: ICellRendererParams<Client>) => <HealthBadge health={p.value as string} />,
        },
        {
          field: "temperatura",
          headerName: "Temperatura",
          minWidth: 145,
          cellRenderer: (p: ICellRendererParams<Client>) => (
            <TemperatureBadge temperature={p.data?.temperatura} compact />
          ),
        },
        {
          field: "nps",
          headerName: "NPS",
          width: 90,
          cellRenderer: (p: ICellRendererParams<Client>) => <NpsPill nps={p.data!.nps} />,
        },
        {
          field: "uso",
          headerName: "Uso",
          minWidth: 140,
          cellRenderer: (p: ICellRendererParams<Client>) => <ProgressBar value={p.data!.uso} />,
        },
        { field: "csm", headerName: "CSM", minWidth: 110, flex: 0.9 },
        {
          field: "desde",
          headerName: "Desde",
          minWidth: 110,
          valueFormatter: (p) => fmtDate(p.value as string),
        },
      ];
      if (!canMutateWorkspace) return base;
      return [
        ...base,
        {
          colId: "actions",
          headerName: "",
          width: 72,
          sortable: false,
          filter: false,
          cellRenderer: (p: ICellRendererParams<Client, unknown, { deleteClient: (id: number) => void }>) => (
            <button
              type="button"
              onClick={() => p.context?.deleteClient(p.data!.id)}
              className="rounded-md border border-danger/30 bg-danger/10 px-2.5 py-1 text-xs font-semibold text-danger-foreground"
            >
              ✕
            </button>
          ),
        },
      ];
    },
    [canMutateWorkspace]
  );

  const defaultColDef = useMemo<ColDef<Client>>(
    () => ({
      sortable: true,
      filter: true,
      resizable: true,
      suppressMovable: false,
    }),
    []
  );

  const fieldClass = "bg-secondary/40";

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-base font-bold text-foreground">Base de Clientes</div>
          <div className="text-xs text-muted-foreground">
            {filtered.length} de {clients.length} clientes
          </div>
        </div>
        {canMutateWorkspace && (
          <Button type="button" size="sm" onClick={openNew} className="shrink-0">
            <Plus size={16} className="mr-1.5" />
            Novo cliente
          </Button>
        )}
      </div>

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="relative min-w-[200px] flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar cliente, cidade ou CSM..."
            className={`w-full ${inputClass}`}
          />
        </div>
        <select value={filterHealth} onChange={(e) => setFilterHealth(e.target.value)} className={selectClass}>
          <option value="">Saúde: Todos</option>
          <option value="green">Saudável</option>
          <option value="yellow">Atenção</option>
          <option value="red">Em Risco</option>
        </select>
        <select value={filterSegment} onChange={(e) => setFilterSegment(e.target.value)} className={selectClass}>
          <option value="">Segmento: Todos</option>
          <option value="residencial">Residencial</option>
          <option value="comercial">Comercial</option>
          <option value="misto">Misto</option>
        </select>
      </div>

      <div className="app-card-surface overflow-hidden rounded-xl p-0">
        <div className="ag-theme-quartz-dark ag-grid-app" style={{ height: 520, width: "100%" }}>
          <AgGridReact<Client>
            theme={AG_GRID_THEME_LEGACY}
            rowData={filtered}
            columnDefs={columnDefs}
            defaultColDef={defaultColDef}
            getRowId={(p) => String(p.data.id)}
            context={{ deleteClient }}
            animateRows
            suppressCellFocus
            overlayNoRowsTemplate='<span class="text-muted-foreground text-sm px-4 py-8">Nenhum cliente encontrado</span>'
          />
        </div>
      </div>

      <Sheet open={sheetOpen} onOpenChange={(open) => (open ? setSheetOpen(true) : closeNew())}>
        <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-lg">
          <SheetHeader>
            <SheetTitle>Nova empresa ou condomínio</SheetTitle>
            <SheetDescription>
              O endereço cadastrado é a fonte de verdade para posicionar o cliente no mapa.
            </SheetDescription>
          </SheetHeader>
          <div className="mt-6 grid gap-4">
            <div className="space-y-2">
              <Label htmlFor="c-nome">Nome do cliente</Label>
              <Input
                id="c-nome"
                className={fieldClass}
                value={form.nome}
                onChange={(e) => setForm((f) => ({ ...f, nome: e.target.value }))}
                placeholder="Ex.: Residencial Jardins"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="c-tipo">Tipo</Label>
              <select
                id="c-tipo"
                value={form.tipoCadastro}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    tipoCadastro: event.target.value as "empresa" | "condominio",
                  }))
                }
                className="flex h-10 w-full rounded-md border border-input bg-secondary/50 px-3 py-2 text-sm"
              >
                <option value="condominio">Condomínio</option>
                <option value="empresa">Empresa</option>
              </select>
            </div>

            <div className="border-t border-border pt-4">
              <div className="mb-3">
                <div className="text-sm font-semibold text-foreground">Endereço e localização</div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Informe o CEP para preencher o endereço e preparar o cliente para o mapa.
                </p>
              </div>
              <AddressForm
                value={form.localizacao}
                onChange={(localizacao) =>
                  setForm((current) => ({ ...current, localizacao }))
                }
                disabled={saving}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="c-seg">Segmento</Label>
              <select
                id="c-seg"
                value={form.segmento}
                onChange={(e) => setForm((f) => ({ ...f, segmento: e.target.value }))}
                className="flex h-10 w-full rounded-md border border-input bg-secondary/50 px-3 py-2 text-sm"
              >
                <option value="residencial">Residencial</option>
                <option value="comercial">Comercial</option>
                <option value="misto">Misto</option>
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="c-temperatura">Temperatura do cliente</Label>
              <select
                id="c-temperatura"
                value={form.temperatura}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    temperatura: e.target.value as CustomerTemperature | "",
                  }))
                }
                className="flex h-10 w-full rounded-md border border-input bg-secondary/50 px-3 py-2 text-sm"
              >
                <option value="">Sem classificação</option>
                {[...CUSTOMER_TEMPERATURES].reverse().map((temperature) => (
                  <option key={temperature} value={temperature}>
                    {CUSTOMER_TEMPERATURE_CONFIG[temperature].label}
                  </option>
                ))}
              </select>
            </div>
            {form.temperatura && (
              <div className="space-y-2">
                <Label htmlFor="c-temperature-note">Observação da temperatura</Label>
                <Textarea
                  id="c-temperature-note"
                  className={fieldClass}
                  rows={2}
                  maxLength={500}
                  value={form.observacaoTemperatura}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, observacaoTemperatura: e.target.value }))
                  }
                />
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="c-un">Unidades</Label>
                <Input
                  id="c-un"
                  type="number"
                  min={0}
                  className={fieldClass}
                  value={form.unidades}
                  onChange={(e) => setForm((f) => ({ ...f, unidades: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="c-mrr">MRR (R$)</Label>
                <Input
                  id="c-mrr"
                  className={fieldClass}
                  value={form.mrr}
                  onChange={(e) => setForm((f) => ({ ...f, mrr: e.target.value }))}
                  placeholder="0"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="c-nps">NPS (0–100)</Label>
                <Input
                  id="c-nps"
                  type="number"
                  min={0}
                  max={100}
                  className={fieldClass}
                  value={form.nps}
                  onChange={(e) => setForm((f) => ({ ...f, nps: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="c-uso">Uso % (0–100)</Label>
                <Input
                  id="c-uso"
                  type="number"
                  min={0}
                  max={100}
                  className={fieldClass}
                  value={form.uso}
                  onChange={(e) => setForm((f) => ({ ...f, uso: e.target.value }))}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="c-csm">CSM</Label>
              <Input
                id="c-csm"
                className={fieldClass}
                value={form.csm}
                onChange={(e) => setForm((f) => ({ ...f, csm: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="c-email">E-mail</Label>
              <Input
                id="c-email"
                type="email"
                className={fieldClass}
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="c-tel">Telefone</Label>
                <Input
                  id="c-tel"
                  className={fieldClass}
                  value={form.telefone}
                  onChange={(e) => setForm((f) => ({ ...f, telefone: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="c-cnpj">CNPJ</Label>
                <Input
                  id="c-cnpj"
                  className={fieldClass}
                  value={form.cnpj}
                  onChange={(e) => setForm((f) => ({ ...f, cnpj: e.target.value }))}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="c-contato">Último contato</Label>
                <Input
                  id="c-contato"
                  type="date"
                  className={fieldClass}
                  value={form.contato}
                  onChange={(e) => setForm((f) => ({ ...f, contato: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="c-desde">Cliente desde</Label>
                <Input
                  id="c-desde"
                  type="date"
                  className={fieldClass}
                  value={form.desde}
                  onChange={(e) => setForm((f) => ({ ...f, desde: e.target.value }))}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="c-estrelas">Avaliação do último contacto (1–10)</Label>
              <Input
                id="c-estrelas"
                type="number"
                min={1}
                max={10}
                className={fieldClass}
                value={form.avaliacaoRelacao}
                onChange={(e) => setForm((f) => ({ ...f, avaliacaoRelacao: e.target.value }))}
              />
              <p className="text-[11px] text-muted-foreground">Usada no Radar: 8–10 saudável, 5–7 atenção, 1–4 risco.</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="c-resumo-contato">Resumo do último contacto</Label>
              <Textarea
                id="c-resumo-contato"
                className={fieldClass}
                rows={3}
                placeholder="Reunião, chamada, notas relevantes…"
                value={form.resumoUltimoContato}
                onChange={(e) => setForm((f) => ({ ...f, resumoUltimoContato: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="c-obs">Observações</Label>
              <Textarea
                id="c-obs"
                className={fieldClass}
                rows={3}
                value={form.obs}
                onChange={(e) => setForm((f) => ({ ...f, obs: e.target.value }))}
              />
            </div>
            {formError && <p className="text-sm text-destructive">{formError}</p>}
            <div className="flex gap-2 pt-2">
              <Button type="button" className="flex-1" onClick={() => void submitNew()} disabled={saving}>
                {saving
                  ? "Preparando localização..."
                  : `Criar ${form.tipoCadastro === "empresa" ? "empresa" : "condomínio"}`}
              </Button>
              <Button type="button" variant="secondary" onClick={closeNew}>
                Cancelar
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
};

export default Clients;
