import type { Data } from "./types";
import { formatDate } from "./dates";
import { toInput } from "./money";

const cell = (v: string) => {
  // Evita que uma planilha interprete o texto como fórmula.
  const s = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return `"${s.replace(/"/g, '""')}"`;
};
const csv = (rows: string[][]) => "\uFEFF" + rows.map((r) => r.map(cell).join(";")).join("\r\n");

export function transactionsCsv(data: Data) {
  const acc = (id: string | null) => data.accounts.find((a) => a.id === id)?.name ?? "";
  const kinds = { income: "Entrada", expense: "Despesa", transfer: "Transferência" };
  return csv([
    ["Data", "Tipo", "Descrição", "Valor", "Categoria", "Conta", "Conta destino", "Observações"],
    ...[...data.transactions].sort((a, b) => a.date.localeCompare(b.date)).map((t) => [
      formatDate(t.date), kinds[t.kind], t.description, toInput(t.amount_cents),
      data.categories.find((c) => c.id === t.category_id)?.name ?? "", acc(t.account_id), acc(t.to_account_id), t.notes,
    ]),
  ]);
}

export function investmentsCsv(data: Data) {
  const kinds = { aporte: "Aporte", resgate: "Resgate", valor: "Atualização de valor" };
  return csv([
    ["Data", "Investimento", "Tipo", "Instituição", "Rentabilidade", "Movimento", "Valor", "Conta"],
    ...[...data.investment_events].sort((a, b) => a.date.localeCompare(b.date)).map((e) => {
      const i = data.investments.find((x) => x.id === e.investment_id)!;
      return [formatDate(e.date), i.name, i.type, i.institution, i.yield_info, kinds[e.kind], toInput(e.amount_cents),
        data.accounts.find((a) => a.id === e.account_id)?.name ?? ""];
    }),
  ]);
}

export function download(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
