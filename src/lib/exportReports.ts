import * as XLSX from "xlsx";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import type { Client, NpsResponse, Ticket } from "@/data/seedData";
import { calcHealth, fmtDate, fmtMRR } from "@/data/seedData";

function healthPt(c: Client): string {
  const h = calcHealth(c);
  if (h === "green") return "Saudável";
  if (h === "yellow") return "Atenção";
  return "Em Risco";
}

function stamp(): string {
  return new Date().toISOString().slice(0, 10);
}

export function exportClientsExcel(clients: Client[]) {
  const headers = [
    "ID",
    "Cliente",
    "Cidade",
    "UF",
    "CEP",
    "Logradouro",
    "Número",
    "Complemento",
    "Bairro",
    "Latitude",
    "Longitude",
    "Status localização",
    "Segmento",
    "Unidades",
    "MRR",
    "NPS",
    "Uso %",
    "Saúde (oper.)",
    "CSM",
    "E-mail",
    "Telefone",
    "Último contacto",
    "Aval. relação (1-10)",
    "Resumo último contacto",
  ];
  const rows = clients.map((c) => [
    c.id,
    c.nome,
    c.cidade,
    c.estado,
    c.localizacao?.address.postalCode ?? "",
    c.localizacao?.address.street ?? "",
    c.localizacao?.address.number ?? "",
    c.localizacao?.address.complement ?? "",
    c.localizacao?.address.neighborhood ?? "",
    c.localizacao?.geolocation.latitude ?? "",
    c.localizacao?.geolocation.longitude ?? "",
    c.localizacao?.geolocation.status ?? "",
    c.segmento,
    c.unidades,
    c.mrr,
    c.nps,
    c.uso,
    healthPt(c),
    c.csm,
    c.email,
    c.telefone,
    c.contato ? fmtDate(c.contato) : "",
    c.avaliacaoRelacao,
    c.resumoUltimoContato?.replace(/\r?\n/g, " ") ?? "",
  ]);
  const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Clientes");
  XLSX.writeFile(wb, `clienthub-clientes-${stamp()}.xlsx`);
}

export function exportClientsPdf(clients: Client[]) {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  doc.setFontSize(14);
  doc.text("ClientHub — Relatório de clientes", 14, 16);
  doc.setFontSize(9);
  doc.text(`Gerado em ${new Date().toLocaleString("pt-BR")}`, 14, 22);

  const head = [
    [
      "ID",
      "Cliente",
      "Cidade/UF",
      "MRR",
      "NPS",
      "Uso",
      "Saúde",
      "CSM",
      "Últ. contacto",
      "Estrelas",
    ],
  ];
  const body = clients.map((c) => [
    String(c.id),
    c.nome,
    `${c.cidade}/${c.estado}`,
    fmtMRR(c.mrr),
    String(c.nps),
    `${c.uso}%`,
    healthPt(c),
    c.csm,
    c.contato ? fmtDate(c.contato) : "—",
    String(c.avaliacaoRelacao),
  ]);

  autoTable(doc, {
    startY: 26,
    head,
    body,
    styles: { fontSize: 7, cellPadding: 1.5 },
    headStyles: { fillColor: [59, 130, 246] },
    margin: { left: 14, right: 14 },
  });

  doc.save(`clienthub-clientes-${stamp()}.pdf`);
}

export function exportNpsExcel(rows: NpsResponse[]) {
  const headers = ["ID", "Cliente", "Respondente", "Nota", "Comentário", "Data"];
  const data = rows.map((r) => [
    r.id,
    r.client,
    r.name,
    r.score,
    r.comment?.replace(/\r?\n/g, " ") ?? "",
    r.date ? fmtDate(r.date) : "",
  ]);
  const ws = XLSX.utils.aoa_to_sheet([headers, ...data]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "NPS");
  XLSX.writeFile(wb, `clienthub-nps-${stamp()}.xlsx`);
}

export function exportNpsPdf(rows: NpsResponse[]) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  doc.setFontSize(14);
  doc.text("ClientHub — Relatório NPS", 14, 16);
  doc.setFontSize(9);
  doc.text(`Gerado em ${new Date().toLocaleString("pt-BR")}`, 14, 22);

  const head = [["Cliente", "Respondente", "Nota", "Data", "Comentário"]];
  const body = rows.map((r) => [
    r.client,
    r.name,
    String(r.score),
    r.date ? fmtDate(r.date) : "",
    (r.comment ?? "").slice(0, 200),
  ]);

  autoTable(doc, {
    startY: 26,
    head,
    body,
    styles: { fontSize: 8, cellPadding: 1.5 },
    headStyles: { fillColor: [59, 130, 246] },
    columnStyles: { 4: { cellWidth: 70 } },
    margin: { left: 14, right: 14 },
  });

  doc.save(`clienthub-nps-${stamp()}.pdf`);
}

export function exportTicketsExcel(tickets: Ticket[]) {
  const headers = [
    "ID",
    "Título",
    "Cliente",
    "Tipo",
    "Prioridade",
    "Estado",
    "CSM",
    "Data",
    "Resumo",
  ];
  const rows = tickets.map((t) => [
    t.id,
    t.title,
    t.client,
    t.type,
    t.priority,
    t.status === "open" ? "Aberto" : t.status === "progress" ? "Em andamento" : "Resolvido",
    t.csm,
    t.date ? fmtDate(t.date) : "",
    (t.desc ?? "").replace(/\r?\n/g, " ").slice(0, 500),
  ]);
  const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Solicitações");
  XLSX.writeFile(wb, `clienthub-solicitacoes-${stamp()}.xlsx`);
}

export function exportTicketsPdf(tickets: Ticket[]) {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  doc.setFontSize(14);
  doc.text("ClientHub — Solicitações (tickets)", 14, 16);
  doc.setFontSize(9);
  doc.text(`Gerado em ${new Date().toLocaleString("pt-BR")}`, 14, 22);

  const head = [["ID", "Título", "Cliente", "Tipo", "Estado", "Data", "Resumo"]];
  const body = tickets.map((t) => [
    String(t.id),
    (t.title ?? "").slice(0, 40),
    (t.client ?? "").slice(0, 24),
    t.type,
    t.status === "open" ? "Aberto" : t.status === "progress" ? "Andamento" : "OK",
    t.date ? fmtDate(t.date) : "",
    (t.desc ?? "").slice(0, 120),
  ]);

  autoTable(doc, {
    startY: 26,
    head,
    body,
    styles: { fontSize: 7, cellPadding: 1 },
    headStyles: { fillColor: [59, 130, 246] },
    columnStyles: { 6: { cellWidth: 80 } },
    margin: { left: 14, right: 14 },
  });

  doc.save(`clienthub-solicitacoes-${stamp()}.pdf`);
}
