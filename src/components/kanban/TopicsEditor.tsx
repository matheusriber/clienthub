import type { KanbanTopic } from "@/data/seedData";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { newKanbanTopicId } from "./kanbanIds";

type TopicsEditorProps = {
  topics: KanbanTopic[];
  onChange: (next: KanbanTopic[]) => void;
  /** Modo leitura (perfil Gestor): sem editar tópicos */
  readOnly?: boolean;
};

export function TopicsEditor({ topics, onChange, readOnly = false }: TopicsEditorProps) {
  const toggle = (itemId: string, done: boolean) => {
    onChange(topics.map((t) => (t.id === itemId ? { ...t, done } : t)));
  };

  const setText = (itemId: string, text: string) => {
    onChange(topics.map((t) => (t.id === itemId ? { ...t, text } : t)));
  };

  const add = () => {
    onChange([...topics, { id: newKanbanTopicId(), text: "", done: false }]);
  };

  const remove = (itemId: string) => {
    onChange(topics.filter((t) => t.id !== itemId));
  };

  return (
    <div className="space-y-3">
      <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Tópicos</div>
      <div className="max-h-[min(50vh,320px)] space-y-2 overflow-y-auto pr-1">
        {topics.map((item) => (
          <div key={item.id} className="flex items-start gap-2">
            <Checkbox
              checked={item.done}
              disabled={readOnly}
              onCheckedChange={(v) => toggle(item.id, v === true)}
              className="mt-1.5"
            />
            <Input
              value={item.text}
              readOnly={readOnly}
              onChange={(e) => setText(item.id, e.target.value)}
              placeholder="Descreva o tópico…"
              className="h-9 flex-1 border-border/70 bg-secondary/30 text-[13px]"
            />
            {!readOnly && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-9 w-9 shrink-0 text-muted-foreground hover:text-foreground"
                onClick={() => remove(item.id)}
                aria-label="Remover tópico"
              >
                ✕
              </Button>
            )}
          </div>
        ))}
      </div>
      {!readOnly && (
        <Button type="button" variant="outline" size="sm" className="w-full border-dashed" onClick={add}>
          <Plus size={14} className="mr-1.5" />
          Cadastrar tópico
        </Button>
      )}
    </div>
  );
}
