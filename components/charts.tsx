"use client";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { money } from "@/lib/money";
import { Empty } from "./ui";

const compact = new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 });
const tooltipStyle = { background: "var(--card)", border: "1px solid var(--line)", borderRadius: 8, fontSize: 12 };

export function Evolution({ rows, series }: {
  rows: Record<string, string | number>[];
  series: { key: string; name: string; color: string; dashed?: boolean }[];
}) {
  if (!rows.length) return <Empty>O gráfico aparece depois do primeiro lançamento.</Empty>;
  return (
    <div className="h-60">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={rows} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="var(--line)" vertical={false} />
          <XAxis dataKey="label" fontSize={11} stroke="var(--muted)" tickLine={false} minTickGap={16} />
          <YAxis fontSize={11} stroke="var(--muted)" tickLine={false} axisLine={false} width={48} tickFormatter={(v) => compact.format(v / 100)} />
          <Tooltip formatter={(v) => money(Number(v))} contentStyle={tooltipStyle} />
          {series.map((s) => (
            <Area key={s.key} dataKey={s.key} name={s.name} stroke={s.color} fill={s.color} fillOpacity={0.08}
              strokeWidth={2} strokeDasharray={s.dashed ? "4 4" : undefined} dot={rows.length === 1} isAnimationActive={false} />
          ))}
        </AreaChart>
      </ResponsiveContainer>
      </div>
  );
}

/** Barras horizontais: mais legíveis que pizza, inclusive no celular. */
export function Bars({ items, empty }: { items: { name: string; value: number }[]; empty: string }) {
  const total = items.reduce((s, i) => s + i.value, 0);
  if (!total) return <Empty>{empty}</Empty>;
  const max = Math.max(...items.map((i) => i.value));
  return (
    <ul className="space-y-3">
      {items.filter((i) => i.value > 0).sort((a, b) => b.value - a.value).map((i) => (
        <li key={i.name} className="text-sm">
          <div className="flex justify-between gap-3">
            <span className="truncate">{i.name}</span>
            <span className="whitespace-nowrap tabular-nums">{money(i.value)} <span className="text-muted">{Math.round((i.value / total) * 100)}%</span></span>
          </div>
          <div className="mt-1 h-1.5 rounded bg-soft"><div className="h-full rounded bg-accent" style={{ width: `${(i.value / max) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  );
}
