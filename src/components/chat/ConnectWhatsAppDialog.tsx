import { useEffect, useState } from "react";
import { Loader2, Smartphone } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { manageConnection, type WhatsAppConnection } from "@/lib/chat/api";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workspaceId: string;
  connection: WhatsAppConnection | null;
  onChanged: () => void;
};

export function ConnectWhatsAppDialog({ open, onOpenChange, workspaceId, connection, onChanged }: Props) {
  const [apiUrl, setApiUrl] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [instanceName, setInstanceName] = useState("");
  const [busy, setBusy] = useState(false);
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [pairingCode, setPairingCode] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setApiUrl(connection?.api_url ?? "");
    setInstanceName(connection?.instance_name ?? "clienthub");
    setApiKey("");
    setQrCode(null);
    setPairingCode(null);
  }, [open, connection?.api_url, connection?.instance_name]);

  // Enquanto o QR está na tela, consulta o status até conectar
  useEffect(() => {
    if (!open || !qrCode) return;
    const timer = window.setInterval(async () => {
      try {
        const res = await manageConnection({ workspaceId, action: "status" });
        if (res.status === "connected") {
          toast.success("WhatsApp conectado!");
          setQrCode(null);
          onChanged();
          onOpenChange(false);
        }
      } catch {
        /* tenta no próximo ciclo */
      }
    }, 3000);
    return () => window.clearInterval(timer);
  }, [open, qrCode, workspaceId, onChanged, onOpenChange]);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Algo deu errado.");
    } finally {
      setBusy(false);
    }
  };

  const saveAndConnect = () =>
    run(async () => {
      await manageConnection({ workspaceId, action: "save", apiUrl, apiKey, instanceName });
      const res = await manageConnection({ workspaceId, action: "connect" });
      onChanged();
      if (res.status === "connected") {
        toast.success("WhatsApp já está conectado.");
        onOpenChange(false);
        return;
      }
      setQrCode(res.qrCode ?? null);
      setPairingCode(res.pairingCode ?? null);
      if (!res.qrCode) toast.error("A Evolution não devolveu o QR code. Tente novamente.");
    });

  const disconnect = () =>
    run(async () => {
      await manageConnection({ workspaceId, action: "disconnect" });
      toast.success("WhatsApp desconectado.");
      onChanged();
    });

  const connected = connection?.status === "connected";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Smartphone size={18} /> Conectar WhatsApp
          </DialogTitle>
          <DialogDescription>
            Use a sua própria Evolution API (open source). Depois de conectar, as conversas dos clientes aparecem aqui.
          </DialogDescription>
        </DialogHeader>

        {qrCode ? (
          <div className="space-y-3 text-center">
            <img
              src={qrCode.startsWith("data:") ? qrCode : `data:image/png;base64,${qrCode}`}
              alt="QR code do WhatsApp"
              className="mx-auto h-64 w-64 rounded-md bg-white p-2"
            />
            <p className="text-sm text-muted-foreground">
              No celular: WhatsApp → Aparelhos conectados → Conectar um aparelho → escaneie o código.
            </p>
            {pairingCode && (
              <p className="text-xs text-muted-foreground">
                Ou use o código de pareamento: <span className="font-mono font-semibold">{pairingCode}</span>
              </p>
            )}
            <Button variant="outline" onClick={() => setQrCode(null)}>Voltar</Button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="evo-url">URL da Evolution API</Label>
              <Input
                id="evo-url"
                placeholder="https://evolution.seudominio.com"
                value={apiUrl}
                onChange={(e) => setApiUrl(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="evo-key">API key</Label>
              <Input
                id="evo-key"
                type="password"
                autoComplete="off"
                placeholder={connection ? "•••••••• (deixe em branco para manter)" : "AUTHENTICATION_API_KEY"}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Fica guardada só no servidor (nunca é enviada de volta ao navegador).
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="evo-instance">Nome da instância</Label>
              <Input id="evo-instance" value={instanceName} onChange={(e) => setInstanceName(e.target.value)} />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button onClick={saveAndConnect} disabled={busy || !apiUrl || !instanceName || (!apiKey && !connection)}>
                {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {connected ? "Salvar e reconectar" : "Salvar e gerar QR code"}
              </Button>
              {connected && (
                <Button variant="outline" onClick={disconnect} disabled={busy}>
                  Desconectar
                </Button>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
