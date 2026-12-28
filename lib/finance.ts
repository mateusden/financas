import type { Data, InvEvent, Transaction } from "./types";
import { addMonths, monthEnd } from "./dates";

const rank = { aporte: 0, resgate: 1, valor: 2 } as const; // "valor" = posição no fim do dia
const chrono = (a: InvEvent, b: InvEvent) =>
  a.date.localeCompare(b.date) || rank[a.kind] - rank[b.kind] ||
  (a.created_at ?? "").localeCompare(b.created_at ?? "");

export type Position = {
  value: number; applied: number; redeemed: number; gain: number;
  invested: number; // aportes - resgates (nunca negativo)
  updatedAt: string | null; estimated: boolean; startedAt: string | null;
};

/** Posição de um investimento em uma data. Nada de rentabilidade presumida. */
export function position(events: InvEvent[], asOf = "9999-12-31"): Position {
  let value = 0, applied = 0, redeemed = 0, after = 0;
  let updatedAt: string | null = null, startedAt: string | null = null;
  for (const e of events.filter((e) => e.date <= asOf).sort(chrono)) {
    startedAt ??= e.date;
    if (e.kind === "valor") { value = e.amount_cents; updatedAt = e.date; after = 0; continue; }
    after++;
    if (e.kind === "aporte") { applied += e.amount_cents; value += e.amount_cents; }
    else { redeemed += e.amount_cents; value = Math.max(0, value - e.amount_cents); }
  }
  // Sem atualização de valor não há rendimento conhecido, salvo resgate acima do aplicado.
  return {
    value, applied, redeemed, gain: value + redeemed - applied,
    invested: Math.max(0, applied - redeemed), updatedAt, startedAt,
    estimated: value > 0 && (updatedAt === null || after > 0),
  };
}

export function accountBalance(data: Data, accountId: string, asOf = "9999-12-31") {
  let total = data.accounts.find((a) => a.id === accountId)?.initial_balance_cents ?? 0;
  for (const t of data.transactions) {
    if (t.date > asOf) continue;
    if (t.account_id === accountId) total += t.kind === "income" ? t.amount_cents : -t.amount_cents;
    if (t.kind === "transfer" && t.to_account_id === accountId) total += t.amount_cents;
  }
  for (const e of data.investment_events)
    if (e.date <= asOf && e.account_id === accountId && e.kind !== "valor")
      total += e.kind === "resgate" ? e.amount_cents : -e.amount_cents;
  return total;
}

export function portfolio(data: Data, asOf?: string) {
  const items = data.investments.map((investment) => ({
    investment,
    ...position(data.investment_events.filter((e) => e.investment_id === investment.id), asOf),
  }));
  const sum = (k: "value" | "applied" | "redeemed" | "gain" | "invested") => items.reduce((s, i) => s + i[k], 0);
  return { items, value: sum("value"), applied: sum("applied"), redeemed: sum("redeemed"), gain: sum("gain"), invested: sum("invested") };
}

export function netWorth(data: Data, asOf?: string) {
  const cash = data.accounts.reduce((s, a) => s + accountBalance(data, a.id, asOf), 0);
  const invested = portfolio(data, asOf).value;
  return { cash, invested, total: cash + invested };
}

export function monthSummary(data: Data, month: string, until = monthEnd(month)) {
  const txs = data.transactions.filter((t) => t.date.startsWith(month) && t.date <= until);
  const sum = (list: Transaction[]) => list.reduce((s, t) => s + t.amount_cents, 0);
  const income = sum(txs.filter((t) => t.kind === "income"));
  const expenses = txs.filter((t) => t.kind === "expense");
  const expense = sum(expenses);
  const map = new Map<string, number>();
  for (const t of expenses) map.set(t.category_id!, (map.get(t.category_id!) ?? 0) + t.amount_cents);
  const byCategory = [...map]
    .map(([id, value]) => ({ id, name: data.categories.find((c) => c.id === id)?.name ?? "Sem categoria", value }))
    .sort((a, b) => b.value - a.value);
  return { income, expense, saved: income - expense, byCategory, count: txs.length };
}

/** Fim de cada mês, terminando em `month`; omite meses anteriores ao primeiro lançamento. */
export function history(data: Data, month: string, months = 12) {
  const dates = [...data.transactions, ...data.investment_events].map((x) => x.date).sort();
  const first = dates[0]?.slice(0, 7);
  if (!first) return [];
  return Array.from({ length: months }, (_, i) => addMonths(month, i - months + 1))
    .filter((m) => m >= first)
    .map((m) => ({ month: m, ...netWorth(data, monthEnd(m)) }));
}
