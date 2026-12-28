import { describe, expect, it } from "vitest";
import { accountBalance, history, monthSummary, netWorth, position } from "../lib/finance";
import { simulate, cdiRate } from "../lib/simulator";
import { parseMoney } from "../lib/money";
import { insights } from "../lib/reports";
import { transactionsCsv } from "../lib/export";
import type { Data, InvEvent, Transaction } from "../lib/types";

const tx = (o: Partial<Transaction>): Transaction => ({ id: Math.random().toString(), kind: "expense", description: "x",
  amount_cents: 100, date: "2026-03-10", category_id: "c", account_id: "a", to_account_id: null, notes: "", ...o });
const ev = (kind: InvEvent["kind"], amount_cents: number, date: string, account_id: string | null = null): InvEvent =>
  ({ id: Math.random().toString(), investment_id: "i", kind, amount_cents, date, account_id });

const data: Data = {
  accounts: [{ id: "a", name: "A", initial_balance_cents: 100000 }, { id: "b", name: "B", initial_balance_cents: 0 }],
  categories: [{ id: "c", name: "Mercado", kind: "expense" }, { id: "s", name: "Salário", kind: "income" }],
  transactions: [
    tx({ kind: "income", amount_cents: 500000, category_id: "s", date: "2026-03-05" }),
    tx({ amount_cents: 120000 }),
    tx({ kind: "transfer", amount_cents: 50000, category_id: null, to_account_id: "b" }),
    tx({ amount_cents: 60000, date: "2026-02-10" }),
  ],
  investments: [{ id: "i", name: "CDB", type: "CDB", institution: "", yield_info: "", notes: "" }],
  investment_events: [ev("aporte", 200000, "2026-03-11", "a"), ev("valor", 210000, "2026-03-31")],
};

describe("saldo e patrimônio", () => {
  it("considera transferências e aportes", () => {
    expect(accountBalance(data, "a")).toBe(100000 + 500000 - 120000 - 50000 - 60000 - 200000);
    expect(accountBalance(data, "b")).toBe(50000);
  });
  it("patrimônio = contas + investimentos; transferência e aporte não alteram o total", () => {
    expect(netWorth(data)).toEqual({ cash: 220000, invested: 210000, total: 430000 });
    expect(netWorth(data, "2026-03-11").total).toBe(420000);
    expect(netWorth(data, "2026-02-28").total).toBe(40000);
  });
  it("resumo do mês ignora transferências e investimentos", () => {
    expect(monthSummary(data, "2026-03")).toMatchObject({ income: 500000, expense: 120000, saved: 380000 });
  });
  it("histórico começa no primeiro lançamento", () => {
    expect(history(data, "2026-03").map((h) => h.month)).toEqual(["2026-02", "2026-03"]);
  });
});

describe("investimentos", () => {
  it("sem atualização não inventa rendimento e marca estimativa", () => {
    expect(position([ev("aporte", 1000, "2026-01-01")])).toMatchObject({ value: 1000, gain: 0, estimated: true });
  });
  it("usa o último valor informado mais movimentos posteriores", () => {
    const p = position([ev("aporte", 100000, "2026-01-01"), ev("valor", 110000, "2026-02-01"),
      ev("aporte", 5000, "2026-02-10"), ev("resgate", 20000, "2026-02-20")]);
    expect(p).toMatchObject({ value: 95000, gain: 10000, estimated: true, updatedAt: "2026-02-01" });
  });
  it("resgate total com lucro", () => {
    expect(position([ev("aporte", 1000, "2026-01-01"), ev("resgate", 1100, "2026-06-01")]))
      .toMatchObject({ value: 0, gain: 100, invested: 0, estimated: false });
  });
});

describe("juros compostos", () => {
  it("12% ao ano em 12 meses", () => expect(simulate(100000, 0, 12, 12).final).toBe(112000));
  it("taxa zero soma aportes", () => expect(simulate(1000, 100, 0, 10)).toMatchObject({ final: 2000, earnings: 0 }));
  it("aportes mensais conferem com a fórmula fechada", () => {
    const r = Math.pow(1.1, 1 / 12) - 1;
    expect(simulate(0, 10000, 10, 36).final).toBe(Math.round((10000 * (Math.pow(1 + r, 36) - 1)) / r));
  });
  it("CDI", () => {
    expect(cdiRate(10, 100)).toBeCloseTo(10, 8);
    expect(cdiRate(10, 110)).toBeGreaterThan(11);
  });
});

describe("entrada, relatórios e CSV", () => {
  it("lê valores em formato brasileiro", () => {
    expect(parseMoney("1.234,56")).toBe(123456);
    expect(parseMoney("1.500")).toBe(150000);
    expect(parseMoney("12.5")).toBe(1250);
    for (const bad of ["", "abc", "1,2,3", "-5", "1,234"]) expect(parseMoney(bad)).toBeNull();
    expect(parseMoney("-5", true)).toBe(-500);
  });
  it("compara o mês em andamento com o mesmo período", () => {
    const a = insights(data, "2026-03", "2026-03-10");
    expect(a[2].a).toContain("100%");
    expect(a[2].a).toContain("mesmo período");
  });
  it("neutraliza fórmulas no CSV", () => {
    const csv = transactionsCsv({ ...data, transactions: [tx({ description: "=1+1" })] });
    expect(csv).toContain(`"'=1+1"`);
  });
});
