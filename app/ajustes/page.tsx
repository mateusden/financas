"use client";
import { useState } from "react";
import { explain, useStore } from "@/components/store";
import { Card, Field, FormModal, Header } from "@/components/ui";
import { today } from "@/lib/dates";
import { download, investmentsCsv, transactionsCsv } from "@/lib/export";
import { accountBalance } from "@/lib/finance";
import { money, parseMoney, toInput } from "@/lib/money";
import { supabase } from "@/lib/supabase";
import type { Account, Category } from "@/lib/types";

export default function Page() {
  const { data, email, save, remove, reload } = useStore();
  const [account, setAccount] = useState<Account | "new" | null>(null);
  const [category, setCategory] = useState<Category | "income" | "expense" | null>(null);
  const [message, setMessage] = useState("");
  const csv = "text/csv;charset=utf-8";

  async function restore(file: File) {
    setMessage("");
    try {
      const backup = JSON.parse(await file.text());
      const keys = ["accounts", "categories", "transactions", "investments", "investment_events"] as const;
      if (backup.version !== 1 || !keys.every((k) => Array.isArray(backup.data?.[k]))) throw new Error("Arquivo de backup inválido.");
      if (!confirm(`Restaurar o backup de ${String(backup.exportedAt).slice(0, 10)}? TODOS os dados atuais serão substituídos.`)) return;
      const { error } = await supabase!.rpc("restore_backup", { payload: backup.data });
      if (error) return setMessage(explain(error));
      await reload();
      setMessage("Backup restaurado.");
    } catch (e) {
      setMessage(e instanceof SyntaxError ? "Arquivo de backup inválido." : (e as Error).message);
    }
  }

  return (
    <>
      <Header title="Ajustes" />
      <div className="grid gap-3 md:grid-cols-2">
        <Card title="Contas" className="md:col-span-2">
          <ul className="divide-y divide-line">
            {data.accounts.map((a) => (
              <li key={a.id}><button className="flex w-full justify-between py-2.5 text-sm hover:bg-soft" onClick={() => setAccount(a)}>
                <span>{a.name}</span><span className="tabular-nums">{money(accountBalance(data, a.id, today()))}</span>
              </button></li>
            ))}
          </ul>
          <button className="btn mt-3" onClick={() => setAccount("new")}>+ Nova conta</button>
        </Card>
        {(["expense", "income"] as const).map((kind) => (
          <Card key={kind} title={kind === "expense" ? "Categorias de despesa" : "Categorias de entrada"}>
            <div className="flex flex-wrap gap-2">
              {data.categories.filter((c) => c.kind === kind).map((c) => (
                <button key={c.id} className="btn-ghost border border-line" onClick={() => setCategory(c)}>{c.name}</button>
              ))}
              <button className="btn-ghost text-accent" onClick={() => setCategory(kind)}>+ Nova</button>
            </div>
          </Card>
        ))}
        <Card title="Exportar e backup" className="md:col-span-2">
          <div className="flex flex-wrap gap-2">
            <button className="btn" onClick={() => download(`backup-financas-${today()}.json`, JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), data }, null, 2), "application/json")}>Baixar backup completo</button>
            <button className="btn-ghost border border-line" onClick={() => download(`movimentacoes-${today()}.csv`, transactionsCsv(data), csv)}>CSV de movimentações</button>
            <button className="btn-ghost border border-line" onClick={() => download(`investimentos-${today()}.csv`, investmentsCsv(data), csv)}>CSV de investimentos</button>
            <label className="btn-ghost border border-line">Restaurar backup
              <input type="file" accept=".json,application/json" className="sr-only" onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) restore(file); }} />
            </label>
          </div>
          <p className="mt-2 text-xs text-muted">O backup contém todos os seus dados sem criptografia. Guarde em local seguro.</p>
          {message && <p role="status" className="mt-2 text-sm">{message}</p>}
        </Card>
        <Card title="Sessão" className="md:col-span-2">
          <p className="mb-2 text-sm text-muted">{email}</p>
          <button className="btn-ghost border border-line" onClick={() => supabase!.auth.signOut()}>Sair</button>
        </Card>
      </div>

      {account && (
        <FormModal title={account === "new" ? "Nova conta" : "Editar conta"} onClose={() => setAccount(null)}
          onDelete={account === "new" ? undefined : () => remove("accounts", account.id)}
          onSubmit={async (f) => {
            const initial = parseMoney(String(f.get("initial") || "0"), true);
            if (initial === null) return "Saldo inicial inválido.";
            const name = String(f.get("name")).trim();
            if (!name) return "Informe o nome.";
            return save("accounts", { id: account === "new" ? undefined : account.id, name, initial_balance_cents: initial });
          }}>
          <Field label="Nome"><input className="input" name="name" maxLength={60} defaultValue={account === "new" ? "" : account.name} required /></Field>
          <Field label="Saldo inicial (R$), antes do primeiro lançamento"><input className="input" name="initial" defaultValue={account === "new" ? "0,00" : toInput(account.initial_balance_cents)} /></Field>
        </FormModal>
      )}
      {category && (
        <FormModal title={typeof category === "string" ? "Nova categoria" : "Editar categoria"} onClose={() => setCategory(null)}
          onDelete={typeof category === "string" ? undefined : () => remove("categories", category.id)}
          onSubmit={async (f) => {
            const name = String(f.get("name")).trim();
            if (!name) return "Informe o nome.";
            return save("categories", typeof category === "string" ? { name, kind: category } : { id: category.id, name });
          }}>
          <Field label="Nome"><input className="input" name="name" maxLength={40} defaultValue={typeof category === "string" ? "" : category.name} required /></Field>
        </FormModal>
      )}
    </>
  );
}
