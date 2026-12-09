import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useData } from "@/contexts/DataContext";
import { supabase } from "@/lib/supabase/client";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { IndicatorsView } from "@/components/chat/IndicatorsView";
import { BoardView } from "@/components/chat/BoardView";
import { HistoryView } from "@/components/chat/HistoryView";

const Atendimentos = () => {
  const { currentWorkspaceId } = useData();
  const workspaceId = currentWorkspaceId as string;
  const queryClient = useQueryClient();

  // Atualiza indicadores e quadro quando chamados mudam em qualquer lugar
  useEffect(() => {
    if (!workspaceId) return;
    const refresh = () => {
      void queryClient.invalidateQueries({ queryKey: ["chat-board-tickets", workspaceId] });
      void queryClient.invalidateQueries({ queryKey: ["chat-metrics"] });
      void queryClient.invalidateQueries({ queryKey: ["chat-history", workspaceId] });
    };
    const channel = supabase
      .channel(`atendimentos-${workspaceId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "chat_tickets", filter: `workspace_id=eq.${workspaceId}` },
        refresh,
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "chat_board_columns", filter: `workspace_id=eq.${workspaceId}` },
        () => void queryClient.invalidateQueries({ queryKey: ["chat-board-columns", workspaceId] }),
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [workspaceId, queryClient]);

  return (
    <Tabs defaultValue="indicadores" className="space-y-5">
      <TabsList>
        <TabsTrigger value="indicadores">Indicadores</TabsTrigger>
        <TabsTrigger value="quadro">Quadro</TabsTrigger>
        <TabsTrigger value="historico">Histórico</TabsTrigger>
      </TabsList>
      <TabsContent value="indicadores">
        <IndicatorsView workspaceId={workspaceId} />
      </TabsContent>
      <TabsContent value="quadro">
        <BoardView workspaceId={workspaceId} />
      </TabsContent>
      <TabsContent value="historico">
        <HistoryView workspaceId={workspaceId} />
      </TabsContent>
    </Tabs>
  );
};

export default Atendimentos;
