import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useWorkspacePermissions } from "@/hooks/useWorkspacePermissions";
import { cn } from "@/lib/utils";
import Tickets from "./Tickets";
import ImplantationBoard from "./ImplantationBoard";
import WorkspaceUsers from "./WorkspaceUsers";

const Gestao = () => {
  const { canManageUsers } = useWorkspacePermissions();

  return (
    <div>
      <Tabs defaultValue="solicitacoes" className="w-full">
        <TabsList
          className={cn(
            "mb-6 grid w-full sm:inline-flex sm:w-auto",
            canManageUsers ? "max-w-2xl grid-cols-3" : "max-w-md grid-cols-2"
          )}
        >
          <TabsTrigger value="solicitacoes">Solicitações</TabsTrigger>
          <TabsTrigger value="implantacao">Implantação</TabsTrigger>
          {canManageUsers && <TabsTrigger value="usuarios">Usuários</TabsTrigger>}
        </TabsList>
        <TabsContent value="solicitacoes" className="mt-0 outline-none">
          <Tickets embedded />
        </TabsContent>
        <TabsContent value="implantacao" className="mt-0 outline-none">
          <ImplantationBoard />
        </TabsContent>
        {canManageUsers && (
          <TabsContent value="usuarios" className="mt-0 outline-none">
            <WorkspaceUsers />
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
};

export default Gestao;
