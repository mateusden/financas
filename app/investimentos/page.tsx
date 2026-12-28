"use client";
import { useState } from "react";
import { Bars, Evolution } from "@/components/charts";
import { explain, useStore } from "@/components/store";
import { Card, Empty, Field, FormModal, Header, Modal, Stat } from "@/components/ui";
import { formatDate, monthShort, today } from "@/lib/dates";
import { history, portfolio, position } from "@/lib/finance";
import { money, parseMoney, toInput } from "@/lib/money";
import { supabase } from "@/lib/supabase";
import type { EventKind, InvEvent, Investment } from "@/lib/types";

const types = ["CDB", "Tesouro Direto", "Poupança", "Fundo", "LCI/LCA", "Ações", "FII", "Previdência", "Outro"];
const kindLabel: Record<EventKind, string> = { aporte: "Aporte", resgate: "Resgate", valor: "Valor atualizado" };
type Open =
  | { type: "investment"; item?: Investment }
  | { type: "event"; investment: Investment; kind: EventKind; event?: InvEvent }
  | { type: "history"; investment: Investment }
  | null;

export default function Page() {
  const { data } = useStore();
  const [open, setOpen] = useState<Open>(null);
  const p = portfolio(data, today());
  const rows = history(data, today().slice(0, 7), 24)
    .map((h) => ({ label: monthShort(h.month), invested: h.month === today().slice(0, 7) ? p.value : h.invested }));
  const byType = new Map<string, number>();
  p.items.forEach((i) => byType.set(i.investment.type, (byType.get(i.investment.type) ?? 0) + i.value));

  return (
    <>
      <Header title="Investimentos"><button className="btn" onClick={() => setOpen({ type: "investment" })}>+ Novo investimento</button></Header>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <div className="col-span-2 lg:col-span-1"><Stat label="Valor atual" value={money(p.value)} note={p.items.some((i) => i.estimated) ? "inclui estimativas" : "últimos valores informados"} /></div>
        <Stat label="Total investido" value={money(p.invested)} note="aportes menos resgates" />
        <Stat label="Rendimentos acumulados" value={money(p.gain)} tone={p.gain < 0 ? "text-neg" : "text-pos"} note="pelos valores informados" />
      </div>
      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <Card title="Evolução do patrimônio investido"><Evolution rows={rows} series={[{ key: "invested", name: "Investido", color: "var(--alt)" }]} /></Card>
        <Card title="Distribuição por tipo"><Bars items={[...byType].map(([name, value]) => ({ name, value }))} empty="Sem valores aplicados." /></Card>
      </div>
      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        {p.items.map(({ investment: i, ...pos }) => (
          <Card key={i.id}>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h2 className="truncate font-semibold">{i.name}</h2>
                <p className="text-xs text-muted">{[i.type, i.institution, i.yield_info].filter(Boolean).join(" · ")}</p>
              </div>
              <button className="btn-ghost" onClick={() => setOpen({ type: "investment", item: i })}>Editar</button>
            </div>
            <div className="mt-2 text-xl font-semibold tabular-nums">{money(pos.value)}</div>
            <p className="text-xs text-muted">
              {pos.estimated ? "Estimativa: " : ""}
              {pos.updatedAt ? `valor informado em ${formatDate(pos.updatedAt)}${pos.estimated ? " + movimentos posteriores" : ""}` : "sem atualização de valor, sem rendimento calculado"}
            </p>
            <p className="mt-1 text-sm">Aplicado {money(pos.applied)} · Resgatado {money(pos.redeemed)} · Rendimento <span className={pos.gain < 0 ? "text-neg" : "text-pos"}>{money(pos.gain)}</span></p>
            {pos.startedAt && <p className="text-xs text-muted">Primeira aplicação em {formatDate(pos.startedAt)}</p>}
            <div className="mt-3 flex flex-wrap gap-1">
              {(["aporte", "resgate", "valor"] as const).map((k) => (
                <button key={k} className="btn-ghost border border-line" onClick={() => setOpen({ type: "event", investment: i, kind: k })}>
                  {k === "valor" ? "Atualizar valor" : kindLabel[k]}
                </button>
              ))}
              <button className="btn-ghost" onClick={() => setOpen({ type: "history", investment: i })}>Histórico</button>
            </div>
          </Card>
        ))}
      </div>
      {!p.items.length && <Card><Empty>Nenhum investimento cadastrado.</Empty></Card>}

      {open?.type === "investment" && <InvestmentModal item={open.item} onClose={() => setOpen(null)} />}
      {open?.type === "event" && <EventModal {...open} onClose={() => setOpen(null)} />}
      {open?.type === "history" && (
        <Modal title={open.investment.name} onClose={() => setOpen(null)}>
          <ul className="divide-y divide-line">
            {data.investment_events.filter((e) => e.investment_id === open.investment.id).sort((a, b) => b.date.localeCompare(a.date)).map((e) => (
              <li key={e.id}>
                <button className="flex w-full justify-between py-2.5 text-left text-sm hover:bg-soft"
                  onClick={() => setOpen({ type: "event", investment: open.investment, kind: e.kind, event: e })}>
                  <span>{formatDate(e.date)} · {kindLabel[e.kind]}</span><span className="tabular-nums">{money(e.amount_cents)}</span>
                </button>
              </li>
            ))}
          </ul>
        </Modal>
      )}
    </>
  );
}

function AccountSelect({ value }: { value?: string | null }) {
  const { data } = useStore();
  return (
    <select className="input" name="account" defaultValue={value ?? (value === null ? "" : data.accounts[0]?.id)}>
      <option value="">Nenhuma (dinheiro que já estava fora das contas)</option>
      {data.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
    </select>
  );
}

const DateInput = ({ value }: { value?: string }) => (
  <input className="input" name="date" type="date" min="1970-01-01" max={today()} defaultValue={value ?? today()} required />
);

function InvestmentModal({ item, onClose }: { item?: Investment; onClose: () => void }) {
  const { data, save, remove, reload } = useStore();
  return (
    <FormModal title={item ? "Editar investimento" : "Novo investimento"} onClose={onClose}
      onDelete={item && (() => remove("investments", item.id))}
      deleteWarning="Excluir o investimento e todo o histórico dele? Aportes e resgates também deixam de afetar o saldo das contas."
      onSubmit={async (f) => {
        const text = (k: string) => String(f.get(k) ?? "").trim();
        const row = { name: text("name"), type: text("type"), institution: text("institution"), yield_info: text("yield"), notes: text("notes") };
        if (!row.name) return "Informe o nome.";
        if (item) return save("investments", { id: item.id, ...row });
        const amount = parseMoney(text("amount"));
        if (!amount) return "Informe o valor aplicado.";
        // Investimento e primeira aplicação precisam existir juntos.
        const id = crypto.randomUUID();
        const inv = await supabase!.from("investments").insert({ id, ...row });
        if (inv.error) return explain(inv.error);
        const first = await supabase!.from("investment_events").insert({ investment_id: id, kind: "aporte", amount_cents: amount, date: text("date"), account_id: text("account") || null });
        if (first.error) { await supabase!.from("investments").delete().eq("id", id); return explain(first.error); }
        await reload();
        return null;
      }}>
      <Field label="Nome"><input className="input" name="name" maxLength={80} defaultValue={item?.name} required /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Tipo">
          <select className="input" name="type" defaultValue={item?.type ?? "CDB"}>
            {[...new Set([...types, ...data.investments.map((i) => i.type)])].map((t) => <option key={t}>{t}</option>)}
          </select>
        </Field>
        <Field label="Instituição"><input className="input" name="institution" maxLength={80} defaultValue={item?.institution} /></Field>
      </div>
      <Field label="Rentabilidade ou indexador"><input className="input" name="yield" maxLength={80} placeholder="Ex.: 102% do CDI" defaultValue={item?.yield_info} /></Field>
      {!item && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Valor aplicado (R$)"><input className="input" name="amount" inputMode="decimal" required /></Field>
            <Field label="Data da aplicação"><DateInput /></Field>
          </div>
          <Field label="Saiu de qual conta?"><AccountSelect value={null} /></Field>
        </>
      )}
      <Field label="Observações"><textarea className="input" name="notes" rows={2} maxLength={1000} defaultValue={item?.notes} /></Field>
    </FormModal>
  );
}

function EventModal({ investment, kind, event, onClose }: { investment: Investment; kind: EventKind; event?: InvEvent; onClose: () => void }) {
  const { data, save, remove } = useStore();
  return (
    <FormModal title={`${event ? "Editar " : ""}${kindLabel[kind]} · ${investment.name}`} onClose={onClose}
      onDelete={event && (() => remove("investment_events", event.id))}
      onSubmit={async (f) => {
        const amount = parseMoney(String(f.get("amount")));
        if (amount === null || (kind !== "valor" && amount === 0)) return "Informe um valor válido.";
        const date = String(f.get("date"));
        if (kind === "resgate") {
          const others = data.investment_events.filter((e) => e.investment_id === investment.id && e.id !== event?.id);
          const available = position(others, date).value;
          if (amount > available && !confirm(`O resgate é maior que o valor registrado nessa data (${money(available)}). A diferença será contada como rendimento. Continuar?`))
            return "Resgate não salvo.";
        }
        return save("investment_events", {
          id: event?.id, investment_id: investment.id, kind, amount_cents: amount, date,
          account_id: kind === "valor" ? null : String(f.get("account")) || null,
        });
      }}>
      {kind === "valor" && <p className="text-sm text-muted">Informe quanto o investimento vale na data, conforme o extrato da instituição. Vale como posição no fim do dia.</p>}
      <div className="grid grid-cols-2 gap-3">
        <Field label="Valor (R$)"><input className="input" name="amount" inputMode="decimal" defaultValue={event && toInput(event.amount_cents)} required /></Field>
        <Field label="Data"><DateInput value={event?.date} /></Field>
      </div>
      {kind !== "valor" && <Field label={kind === "aporte" ? "Saiu de qual conta?" : "Entrou em qual conta?"}><AccountSelect value={event ? event.account_id : undefined} /></Field>}
    </FormModal>
  );
}
