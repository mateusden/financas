import type { Data } from "./types";
import { addMonths, monthEnd, monthLabel, formatDate, today } from "./dates";
import { monthSummary, netWorth } from "./finance";
import { money } from "./money";

const pct = (n: number) => `${Math.abs(n).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;

export function insights(data: Data, month: string, now = today()) {
  const current = month === now.slice(0, 7);
  const until = current ? now : monthEnd(month);
  const prevMonth = addMonths(month, -1);
  // Mês em andamento: compara o mesmo intervalo de dias do mês anterior.
  const prevEnd = monthEnd(prevMonth);
  const sameDay = `${prevMonth}-${now.slice(8)}`;
  const prevUntil = current && sameDay < prevEnd ? sameDay : prevEnd;
  const s = monthSummary(data, month, until);
  const p = monthSummary(data, prevMonth, prevUntil);
  const label = monthLabel(month);
  const out: { q: string; a: string }[] = [];

  out.push({ q: "Quanto gastei?", a: s.expense
    ? `Em ${label}${current ? `, até ${formatDate(until)},` : ""} você gastou ${money(s.expense)}.`
    : `Não há despesas registradas em ${label}.` });

  const top = s.byCategory[0];
  out.push({ q: "Qual categoria concentrou mais despesas?", a: top
    ? `${top.name}: ${money(top.value)}, ou ${pct((top.value / s.expense) * 100)} das despesas.`
    : "Sem despesas para comparar." });

  let change = `Não há despesas em ${monthLabel(prevMonth)} para comparar.`;
  if (p.expense) {
    const diff = s.expense - p.expense;
    change = diff === 0 ? "Você gastou o mesmo valor do mês anterior."
      : `Você gastou ${money(Math.abs(diff))} (${pct((diff / p.expense) * 100)}) a ${diff > 0 ? "mais" : "menos"} que em ${monthLabel(prevMonth)}${current ? " no mesmo período" : ""}.`;
    const ids = new Set([...s.byCategory, ...p.byCategory].map((c) => c.id));
    const moves = [...ids].map((id) => {
      const a = s.byCategory.find((c) => c.id === id), b = p.byCategory.find((c) => c.id === id);
      return { name: (a ?? b)!.name, diff: (a?.value ?? 0) - (b?.value ?? 0) };
    }).filter((m) => m.diff).sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff));
    if (moves[0]) change += ` A maior variação foi em ${moves[0].name} (${moves[0].diff > 0 ? "+" : "−"}${money(Math.abs(moves[0].diff))}).`;
  }
  out.push({ q: "Como meus gastos mudaram?", a: change });

  let saved = "Sem entradas ou despesas no período.";
  if (s.income || s.expense)
    saved = s.saved >= 0
      ? `Sobraram ${money(s.saved)}${s.income ? `, ${pct((s.saved / s.income) * 100)} das entradas` : ""}.`
      : `As despesas superaram as entradas em ${money(-s.saved)}.`;
  out.push({ q: "Quanto consegui economizar?", a: saved });

  const start = netWorth(data, prevEnd).total, end = netWorth(data, until).total;
  const d = end - start;
  out.push({ q: "Como meu patrimônio evoluiu?", a: d === 0
    ? `Ficou estável em ${money(end)}.`
    : `${d > 0 ? "Cresceu" : "Diminuiu"} ${money(Math.abs(d))}, de ${money(start)} no fim de ${monthLabel(prevMonth)} para ${money(end)} em ${formatDate(until)}.` });

  return out;
}
