import { FileText, Download } from "lucide-react";
import { toast } from "sonner";
import { useData } from "@/contexts/DataContext";
import {
  exportClientsExcel,
  exportClientsPdf,
  exportNpsExcel,
  exportNpsPdf,
  exportTicketsExcel,
  exportTicketsPdf,
} from "@/lib/exportReports";

type ReportKey = "clientes" | "nps" | "tickets";
type FormatKey = "excel" | "pdf";

const Reports = () => {
  const { clients, tickets, nps } = useData();

  const runExport = (report: ReportKey, format: FormatKey) => {
    try {
      if (report === "clientes") {
        if (clients.length === 0) {
          toast.message("Sem dados", { description: "Não há clientes para exportar." });
          return;
        }
        if (format === "excel") exportClientsExcel(clients);
        else exportClientsPdf(clients);
        toast.success("Download iniciado", { description: `Relatório de clientes (${format.toUpperCase()}).` });
        return;
      }
      if (report === "nps") {
        if (nps.length === 0) {
          toast.message("Sem dados", { description: "Não há respostas NPS para exportar." });
          return;
        }
        if (format === "excel") exportNpsExcel(nps);
        else exportNpsPdf(nps);
        toast.success("Download iniciado", { description: `Relatório NPS (${format.toUpperCase()}).` });
        return;
      }
      if (tickets.length === 0) {
        toast.message("Sem dados", { description: "Não há solicitações para exportar." });
        return;
      }
      if (format === "excel") exportTicketsExcel(tickets);
      else exportTicketsPdf(tickets);
      toast.success("Download iniciado", { description: `Relatório de solicitações (${format.toUpperCase()}).` });
    } catch (e) {
      console.error(e);
      toast.error("Falha ao exportar", { description: "Tente novamente ou verifique a consola." });
    }
  };

  const cards: {
    key: ReportKey;
    title: string;
    desc: string;
  }[] = [
    { key: "clientes", title: "Relatório de Clientes", desc: "Base completa com métricas de saúde, NPS e uso" },
    { key: "nps", title: "Relatório de NPS", desc: "Análise detalhada de satisfação e tendências" },
    { key: "tickets", title: "Relatório de Tickets", desc: "Histórico de solicitações e tempo de resolução" },
  ];

  return (
    <div>
      <div className="mb-5">
        <div className="text-base font-bold text-foreground">Exportar Relatórios</div>
        <div className="text-xs text-muted-foreground">
          Os ficheiros são gerados no navegador a partir dos dados do espaço actual (Excel .xlsx ou PDF).
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
        {cards.map((r) => (
          <div key={r.key} className="app-card-surface rounded-xl p-6">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
              <FileText size={22} className="text-primary" />
            </div>
            <div className="mb-1 text-[15px] font-bold text-foreground">{r.title}</div>
            <div className="mb-5 text-xs leading-relaxed text-muted-foreground">{r.desc}</div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => runExport(r.key, "excel")}
                className="flex items-center gap-1.5 rounded-lg border border-border bg-secondary/30 px-3.5 py-2 text-xs font-semibold text-foreground transition-all hover:border-primary/40 hover:bg-secondary"
              >
                <Download size={12} />
                Excel
              </button>
              <button
                type="button"
                onClick={() => runExport(r.key, "pdf")}
                className="flex items-center gap-1.5 rounded-lg border border-border bg-secondary/30 px-3.5 py-2 text-xs font-semibold text-foreground transition-all hover:border-primary/40 hover:bg-secondary"
              >
                <Download size={12} />
                PDF
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default Reports;
