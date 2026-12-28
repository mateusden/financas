"use client";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { supabase } from "@/lib/supabase";
import type { Data } from "@/lib/types";
import { Field } from "./ui";

export type Table = keyof Data;
type Store = {
  data: Data;
  email: string;
  reload: () => Promise<void>;
  /** Insere (sem id) ou atualiza. Devolve a mensagem de erro, ou null. */
  save: (table: Table, row: Record<string, unknown>) => Promise<string | null>;
  remove: (table: Table, id: string) => Promise<string | null>;
};
const Ctx = createContext<Store | null>(null);
export const useStore = () => useContext(Ctx)!;

export function explain(error: { code?: string; message: string }) {
  if (error.code === "23505") return "Já existe um item com esse nome.";
  if (error.code === "23503") return "Este item está em uso em algum lançamento e não pode ser excluído.";
  if (error.code === "23514") return "Algum valor está fora do permitido. Confira os campos.";
  return `Não foi possível concluir: ${error.message}`;
}

async function fetchAll(table: Table) {
  const rows: unknown[] = [];
  // O Supabase devolve no máximo 1000 linhas por consulta.
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase!.from(table).select("*").order("created_at").order("id").range(from, from + 999);
    if (error) throw error;
    rows.push(...data);
    if (data.length < 1000) return rows;
  }
}

const tables: Table[] = ["accounts", "categories", "transactions", "investments", "investment_events"];
const links = [
  ["/", "Início"], ["/movimentacoes", "Extrato"], ["/investimentos", "Investir"],
  ["/relatorios", "Relatórios"], ["/simulador", "Simulador"], ["/ajustes", "Ajustes"],
];

export function App({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<{ id: string; email: string } | null | undefined>(undefined);
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const path = usePathname();

  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") navigator.serviceWorker.register("/sw.js");
    if (!supabase) return;
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      setUser(s ? { id: s.user.id, email: s.user.email ?? "" } : null);
      if (!s) setData(null);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const reload = useCallback(async () => {
    try {
      const results = await Promise.all(tables.map(fetchAll));
      const next = Object.fromEntries(tables.map((t, i) => [t, results[i]])) as Data;
      // Ordem alfabética, com "Outros" no fim.
      next.categories.sort((a, b) => Number(a.name === "Outros") - Number(b.name === "Outros") || a.name.localeCompare(b.name, "pt-BR"));
      setData(next);
      setError("");
    } catch (e) {
      setError(explain(e as Error));
    }
  }, []);

  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    (async () => {
      const owner = await supabase!.rpc("is_owner");
      if (owner.error) return setError(explain(owner.error));
      if (!owner.data) return setError("Esta conta não é a dona do app. Rode o arquivo supabase/definir-dono.sql (veja o README).");
      const seed = await supabase!.rpc("seed_defaults");
      if (seed.error) return setError(explain(seed.error));
      await reload();
    })();
    // Ao voltar para o app, busca o que foi lançado em outro aparelho.
    const onFocus = () => document.visibilityState === "visible" && reload();
    document.addEventListener("visibilitychange", onFocus);
    return () => document.removeEventListener("visibilitychange", onFocus);
  }, [userId, reload]);

  const save: Store["save"] = async (table, { id, ...row }) => {
    const q = id ? supabase!.from(table).update(row).eq("id", id as string) : supabase!.from(table).insert(row);
    const { data: saved, error } = await q.select("id");
    if (error) return explain(error);
    if (!saved.length) return "Nada foi salvo. O item pode ter sido excluído em outro aparelho.";
    await reload();
    return null;
  };
  const remove: Store["remove"] = async (table, id) => {
    const { error } = await supabase!.from(table).delete().eq("id", id);
    if (error) return explain(error);
    await reload();
    return null;
  };

  if (!supabase)
    return <Center><h1 className="text-lg font-semibold">Falta configurar o Supabase</h1>
      <p className="mt-2 text-sm text-muted">Defina NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY e publique de novo. O README explica o passo a passo.</p></Center>;
  if (user === undefined) return <Center><p className="text-muted">Carregando…</p></Center>;
  if (!user) return <Login />;
  if (!data)
    return <Center>{error
      ? <><p role="alert" className="text-sm text-neg">{error}</p>
          <div className="mt-4 flex gap-2"><button className="btn" onClick={() => location.reload()}>Tentar de novo</button>
          <button className="btn-ghost" onClick={() => supabase!.auth.signOut()}>Sair</button></div></>
      : <p className="text-muted">Carregando seus dados…</p>}</Center>;

  return (
    <Ctx.Provider value={{ data, email: user.email, reload, save, remove }}>
      <div className="md:flex">
        <nav className="fixed inset-x-0 bottom-0 z-10 grid grid-cols-6 border-t border-line bg-card pb-[env(safe-area-inset-bottom)] md:sticky md:top-0 md:flex md:h-screen md:w-48 md:flex-col md:gap-1 md:border-r md:border-t-0 md:p-3">
          <div className="hidden px-3 py-2 font-semibold md:block">Minhas finanças</div>
          {links.map(([href, label]) => (
            <Link key={href} href={href} aria-current={path === href ? "page" : undefined}
              className="truncate py-3.5 text-center text-[11px] text-muted aria-[current=page]:font-semibold aria-[current=page]:text-accent md:rounded-lg md:px-3 md:py-2 md:text-left md:text-sm md:aria-[current=page]:bg-soft">
              {label}
            </Link>
          ))}
        </nav>
        <main className="mx-auto w-full min-w-0 max-w-5xl p-4 pb-24 md:p-8">
          {error && <p role="alert" className="mb-4 text-sm text-neg">{error}</p>}
          {children}
        </main>
      </div>
    </Ctx.Provider>
  );
}

const Center = ({ children }: { children: React.ReactNode }) => (
  <div className="mx-auto flex min-h-screen max-w-sm flex-col justify-center p-6">{children}</div>
);

function Login() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <Center>
      <h1 className="mb-6 text-xl font-semibold">Minhas finanças</h1>
      <form className="space-y-3" onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        setBusy(true); setError("");
        const { error } = await supabase!.auth.signInWithPassword({ email: String(f.get("email")), password: String(f.get("password")) });
        setBusy(false);
        if (error) setError(error.message === "Invalid login credentials" ? "E-mail ou senha incorretos." : error.message);
      }}>
        <Field label="E-mail"><input className="input" name="email" type="email" autoComplete="username" required /></Field>
        <Field label="Senha"><input className="input" name="password" type="password" autoComplete="current-password" required /></Field>
        {error && <p role="alert" className="text-sm text-neg">{error}</p>}
        <button className="btn w-full" disabled={busy}>{busy ? "Entrando…" : "Entrar"}</button>
      </form>
    </Center>
  );
}
