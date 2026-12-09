import { useMemo, useState } from "react";
import { Loader2, MessageCircle, Phone, User, X } from "lucide-react";
import { normalizePhone, samePhone, type ChatConversation } from "@/lib/chat/api";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

type ClientLike = { id: number | string; nome: string; telefone: string; cidade?: string };
type Target = { name: string; phone: string };
type Suggestion = Target & { kind: "client" | "contact" | "number"; hint?: string };

const plain = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

export function NewConversationDialog({
  open,
  onOpenChange,
  clients,
  conversations,
  sending,
  onStart,
  onOpenExisting,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clients: ClientLike[];
  conversations: ChatConversation[];
  sending: boolean;
  onStart: (input: { phone: string; name: string; text: string; conversationId?: string }) => void;
  onOpenExisting: (conversationId: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [target, setTarget] = useState<Target | null>(null);
  const [text, setText] = useState("");

  const reset = () => {
    setQuery("");
    setTarget(null);
    setText("");
  };

  const suggestions = useMemo<Suggestion[]>(() => {
    const term = plain(query.trim());
    if (!term) return [];
    const digits = normalizePhone(query);
    const result: Suggestion[] = [];

    for (const client of clients) {
      if (!client.telefone?.trim()) continue;
      const matchesName = plain(client.nome).includes(term);
      const matchesPhone = digits.length >= 4 && normalizePhone(client.telefone).includes(digits);
      if (matchesName || matchesPhone) {
        result.push({ kind: "client", name: client.nome, phone: client.telefone, hint: client.cidade });
      }
      if (result.length >= 8) break;
    }

    for (const conversation of conversations) {
      if (result.length >= 12) break;
      if (conversation.is_group) continue;
      const matchesName = plain(conversation.contact_name).includes(term);
      const matchesPhone = digits.length >= 4 && normalizePhone(conversation.contact_phone).includes(digits);
      if (!matchesName && !matchesPhone) continue;
      if (result.some((item) => samePhone(item.phone, conversation.contact_phone))) continue;
      result.push({
        kind: "contact",
        name: conversation.contact_name || conversation.contact_phone,
        phone: conversation.contact_phone,
        hint: "Já conversou com você",
      });
    }

    if (digits.length >= 10 && !result.some((item) => samePhone(item.phone, digits))) {
      result.push({ kind: "number", name: `Usar o número ${query.trim()}`, phone: digits });
    }
    return result;
  }, [query, clients, conversations]);

  const existing = target ? conversations.find((conversation) => !conversation.is_group && samePhone(conversation.contact_phone, target.phone)) : undefined;

  const close = (next: boolean) => {
    if (!next) reset();
    onOpenChange(next);
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Nova conversa</DialogTitle>
          <DialogDescription>Busque pelo nome do cliente já cadastrado ou digite um número (DDD + telefone).</DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          {!target ? (
            <div className="space-y-2">
              <Input autoFocus placeholder="Nome do cliente ou telefone" value={query} onChange={(event) => setQuery(event.target.value)} />
              {query.trim() && suggestions.length === 0 && (
                <p className="px-1 text-[12.5px] text-muted-foreground">
                  Nenhum cliente com telefone encontrado. Digite o número completo (DDD + telefone) para iniciar.
                </p>
              )}
              {suggestions.length > 0 && (
                <ul className="max-h-60 overflow-y-auto rounded-lg border border-border/60">
                  {suggestions.map((item) => (
                    <li key={`${item.kind}-${item.phone}`}>
                      <button
                        type="button"
                        onClick={() => setTarget({ name: item.kind === "number" ? item.phone : item.name, phone: item.phone })}
                        className="flex w-full items-center gap-3 px-3 py-2 text-left text-[13px] hover:bg-secondary/60"
                      >
                        {item.kind === "number" ? <Phone size={15} /> : <User size={15} />}
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium">{item.name}</span>
                          {item.kind !== "number" && (
                            <span className="block truncate text-[11.5px] text-muted-foreground">
                              {item.phone}
                              {item.hint ? ` · ${item.hint}` : ""}
                            </span>
                          )}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : (
            <>
              <div className="flex items-center gap-3 rounded-lg border border-border/60 px-3 py-2 text-[13px]">
                <User size={16} />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{target.name}</div>
                  <div className="text-[11.5px] text-muted-foreground">{target.phone}</div>
                </div>
                <Button type="button" variant="ghost" size="icon" className="h-7 w-7" onClick={() => setTarget(null)} title="Trocar contato">
                  <X size={14} />
                </Button>
              </div>

              {existing && (
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={() => {
                    onOpenExisting(existing.id);
                    close(false);
                  }}
                >
                  <MessageCircle size={15} className="mr-2" /> Abrir conversa que já existe
                </Button>
              )}

              <Textarea
                autoFocus
                placeholder={existing ? "Ou escreva uma mensagem para enviar agora" : "Mensagem"}
                value={text}
                onChange={(event) => setText(event.target.value)}
                rows={3}
              />
              <Button
                onClick={() => {
                  onStart({ phone: target.phone, name: target.name, text, conversationId: existing?.id });
                  reset();
                }}
                disabled={sending || !text.trim()}
              >
                {sending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Enviar
              </Button>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
