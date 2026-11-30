"use client";

import { QuickSort, type QuickSortValue } from "@/components/ui/QuickSort";
import { useMemo, useState } from "react";
import { Download } from "lucide-react";
import { SensitiveValue } from "@/components/ui/PrivacyContext";
import type { AccountPayable } from "@/features/accounts-payable/types/accountPayableTypes";
import { projectFixedExpenseAccounts } from "@/features/accounts-payable/utils/fixedExpenseProjection";
import type { AccountReceivable } from "@/features/accounts-receivable/types/accountReceivableTypes";
import type { FixedExpense } from "@/features/fixed-expenses/types/fixedExpenseTypes";
import type { Purchase } from "@/features/purchases/types/purchaseTypes";
import { todaySaoPaulo } from "@/lib/formatters/br";
import { buildReportEntries, forecastBuckets, inRange, monthlySeries, percentChange, rankBy, sumBy, type EntryKind, type EntryOrigin, type MonthPoint, type ReportEntry } from "../utils/reportData";

const money = new Intl.NumberFormat("pt-BR", { currency: "BRL", style: "currency" });
const compact = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1, notation: "compact" });
const fieldClass = "mt-1 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-cyan-600 focus:ring-2 focus:ring-cyan-100";
const monthNames = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

type Preset = "1" | "3" | "6" | "12" | "custom";
type Tab = "analitico" | "comparativo" | "previsao" | "consulta";

function startOfMonth(date: Date) { return new Date(date.getFullYear(), date.getMonth(), 1); }
function endOfMonth(date: Date) { return new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59, 59); }
function toInput(date: Date) { return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`; }
function fromInput(value: string, endOfDay = false) {
  const [year, month, day] = value.split("-").map(Number);
  return year ? new Date(year, month - 1, day, endOfDay ? 23 : 0, endOfDay ? 59 : 0, endOfDay ? 59 : 0) : null;
}
function formatDate(date: Date) { return date.toLocaleDateString("pt-BR"); }

function csvCell(value: string | number) { return `"${String(value).replace(/"/g, "\"\"")}"`; }
function downloadCsv(filename: string, rows: (string | number)[][]) {
  const csv = `﻿${rows.map((row) => row.map(csvCell).join(";")).join("\r\n")}`;
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.download = filename;
  link.href = url;
  link.click();
  URL.revokeObjectURL(url);
}

/** Gráfico de barras agrupadas em CSS (sem biblioteca). */
function BarChart({ points, series }: { points: MonthPoint[]; series: { key: keyof MonthPoint; label: string; color: string }[] }) {
  const max = Math.max(1, ...points.flatMap((point) => series.map((item) => Number(point[item.key]) || 0)));
  const summary = points.map((point) => `${point.label}: ${series.map((item) => `${item.label} ${money.format(Number(point[item.key]) || 0)}`).join(", ")}`).join("; ");
  return (
    <div>
      <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-600">
        {series.map((item) => <span className="inline-flex items-center gap-1.5" key={item.key}><i className="inline-block size-2.5 rounded-sm" style={{ backgroundColor: item.color }} />{item.label}</span>)}
      </div>
      <div aria-label={summary} className="mt-3 overflow-x-auto" role="img">
        <div className="flex h-48 min-w-full items-end gap-3 border-b border-slate-200 px-1" style={{ minWidth: points.length * 44 }}>
          {points.map((point) => (
            <div className="flex flex-1 items-end justify-center gap-1" key={point.key}>
              {series.map((item) => {
                const value = Number(point[item.key]) || 0;
                return <div className="w-3.5 rounded-t sm:w-4" key={item.key} style={{ backgroundColor: item.color, height: `${Math.max((value / max) * 176, value ? 3 : 0)}px` }} title={`${point.label} · ${item.label}: ${money.format(value)}`} />;
              })}
            </div>
          ))}
        </div>
        <div className="flex gap-3 px-1 pt-1.5" style={{ minWidth: points.length * 44 }}>
          {points.map((point) => <span className="flex-1 text-center text-[11px] text-slate-500" key={point.key}>{point.label}</span>)}
        </div>
      </div>
    </div>
  );
}

function RankList({ color = "#0891b2", empty, items }: { color?: string; empty: string; items: { label: string; value: number }[] }) {
  const max = Math.max(1, ...items.map((item) => item.value));
  if (!items.length) return <p className="mt-3 text-sm text-slate-500">{empty}</p>;
  return (
    <div className="mt-3 space-y-2.5">
      {items.map((item) => (
        <div key={item.label}>
          <div className="flex justify-between gap-3 text-sm"><span className="truncate text-slate-700">{item.label}</span><strong className="shrink-0"><SensitiveValue value={money.format(item.value)} /></strong></div>
          <div className="mt-1 h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full" style={{ backgroundColor: color, width: `${(item.value / max) * 100}%` }} /></div>
        </div>
      ))}
    </div>
  );
}

function Panel({ children, hint, title }: { children: React.ReactNode; hint?: string; title: string }) {
  return <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><h3 className="text-sm font-semibold text-slate-950 sm:text-base">{title}</h3>{hint ? <p className="mt-0.5 text-xs text-slate-500">{hint}</p> : null}{children}</section>;
}

function Stat({ helper, label, tone, value }: { helper: string; label: string; tone: string; value: number }) {
  return <article className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm sm:p-4"><p className="text-xs font-medium text-slate-500 sm:text-sm">{label}</p><strong className={`mt-1 block text-base sm:text-2xl ${tone}`}><SensitiveValue value={money.format(value)} /></strong><span className="mt-0.5 block text-[11px] text-slate-500 sm:text-xs">{helper}</span></article>;
}

function Delta({ value }: { value: number }) {
  if (!Number.isFinite(value) || value === 0) return <span className="text-xs text-slate-500">sem variação</span>;
  return <span className={`text-xs font-semibold ${value > 0 ? "text-rose-700" : "text-emerald-700"}`}>{value > 0 ? "▲" : "▼"} {Math.abs(value).toFixed(1).replace(".", ",")}%</span>;
}

const kindOptions: ("Todos" | EntryKind)[] = ["Todos", "Pago", "A pagar", "Recebido", "A receber"];
const originOptions: ("Todas" | EntryOrigin)[] = ["Todas", "Compras", "Despesas fixas", "Outros lançamentos", "Contas a receber"];

export function FinancialReports({ accounts, fixedExpenses, receivables }: { accounts: AccountPayable[]; fixedExpenses: FixedExpense[]; purchases: Purchase[]; receivables: AccountReceivable[] }) {
  const today = useMemo(() => todaySaoPaulo(), []);
  const [preset, setPreset] = useState<Preset>("6");
  const [customStart, setCustomStart] = useState(toInput(startOfMonth(today)));
  const [customEnd, setCustomEnd] = useState(toInput(endOfMonth(today)));
  const [tab, setTab] = useState<Tab>("analitico");

  const range = useMemo(() => {
    if (preset === "custom") {
      const start = fromInput(customStart) || startOfMonth(today);
      const end = fromInput(customEnd, true) || endOfMonth(today);
      return start <= end ? { end, start } : { end: start, start: end };
    }
    const months = Number(preset);
    return { end: endOfMonth(today), start: new Date(today.getFullYear(), today.getMonth() - months + 1, 1) };
  }, [preset, customStart, customEnd, today]);

  const entries = useMemo(() => buildReportEntries(accounts, receivables), [accounts, receivables]);
  const periodEntries = useMemo(() => entries.filter((entry) => inRange(entry.date, range.start, range.end)), [entries, range]);
  const series = useMemo(() => monthlySeries(entries, range.start, range.end), [entries, range]);
  const outflows = periodEntries.filter((entry) => entry.kind === "Pago" || entry.kind === "A pagar");
  const entrou = sumBy(periodEntries, "Recebido");
  const saiu = sumBy(periodEntries, "Pago");
  const aPagar = sumBy(periodEntries, "A pagar");
  const peak = series.reduce<MonthPoint | null>((best, point) => (!best || point.pago + point.aPagar > best.pago + best.aPagar ? point : best), null);
  const monthsWithData = series.filter((point) => point.pago + point.aPagar > 0);
  const average = monthsWithData.length ? monthsWithData.reduce((total, point) => total + point.pago + point.aPagar, 0) / monthsWithData.length : 0;

  const presets: { id: Preset; label: string }[] = [{ id: "1", label: "Este mês" }, { id: "3", label: "3 meses" }, { id: "6", label: "6 meses" }, { id: "12", label: "12 meses" }, { id: "custom", label: "Personalizado" }];
  const tabs: { id: Tab; label: string }[] = [{ id: "analitico", label: "Analítico" }, { id: "comparativo", label: "Comparativo" }, { id: "previsao", label: "Previsão" }, { id: "consulta", label: "Consulta" }];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Período do relatório">
          {presets.map((item) => (
            <button aria-pressed={preset === item.id} className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold transition ${preset === item.id ? "border-slate-950 bg-slate-950 text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"}`} key={item.id} onClick={() => setPreset(item.id)} type="button">{item.label}</button>
          ))}
        </div>
        {preset === "custom" ? (
          <div className="grid grid-cols-2 gap-2 sm:w-80">
            <label className="text-xs font-medium text-slate-600">De<input className={fieldClass} onChange={(event) => setCustomStart(event.target.value)} type="date" value={customStart} /></label>
            <label className="text-xs font-medium text-slate-600">Até<input className={fieldClass} onChange={(event) => setCustomEnd(event.target.value)} type="date" value={customEnd} /></label>
          </div>
        ) : <p className="text-xs text-slate-500">{formatDate(range.start)} a {formatDate(range.end)}</p>}
      </div>

      <div className="grid grid-cols-2 gap-2 sm:gap-4 lg:grid-cols-4">
        <Stat helper="Recebido no período" label="Entrou" tone="text-emerald-700" value={entrou} />
        <Stat helper="Pago no período" label="Saiu" tone="text-rose-700" value={saiu} />
        <Stat helper="Entrou menos saiu" label="Saldo" tone={entrou - saiu >= 0 ? "text-teal-700" : "text-rose-700"} value={entrou - saiu} />
        <Stat helper={`${periodEntries.filter((entry) => entry.kind === "A pagar").length} conta(s) em aberto`} label="A pagar no período" tone="text-amber-700" value={aPagar} />
      </div>

      <div className="flex gap-1 overflow-x-auto border-b border-slate-200" role="tablist">
        {tabs.map((item) => (
          <button aria-selected={tab === item.id} className={`shrink-0 border-b-2 px-4 py-2.5 text-sm font-semibold transition ${tab === item.id ? "border-cyan-700 text-cyan-800" : "border-transparent text-slate-500 hover:text-slate-800"}`} key={item.id} onClick={() => setTab(item.id)} role="tab" type="button">{item.label}</button>
        ))}
      </div>

      {tab === "analitico" ? (
        <div className="space-y-4">
          <div className="grid gap-4 xl:grid-cols-[2fr_1fr]">
            <Panel hint="Quanto foi pago e quanto ficou em aberto em cada mês" title="Despesas mês a mês">
              <BarChart points={series} series={[{ color: "#0891b2", key: "pago", label: "Pago" }, { color: "#f59e0b", key: "aPagar", label: "A pagar" }]} />
              {peak && peak.pago + peak.aPagar > 0 ? <p className="mt-3 text-center text-xs text-slate-500">Mês com maior despesa: <strong>{peak.label}</strong> · média mensal <SensitiveValue value={money.format(average)} /></p> : null}
            </Panel>
            <Panel hint="Pago + a pagar no período" title="Por categoria"><RankList empty="Sem despesas no período." items={rankBy(outflows, "category")} /></Panel>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <Panel hint="Para quem mais vai o dinheiro (pago + a pagar)" title="Top fornecedores"><RankList empty="Sem despesas no período." items={rankBy(outflows, "party")} /></Panel>
            <Panel hint="Gasto de cada unidade" title="Por loja"><RankList color="#0f766e" empty="Sem despesas no período." items={rankBy(outflows, "store")} /></Panel>
          </div>
        </div>
      ) : null}

      {tab === "comparativo" ? <Comparativo entries={entries} series={series} /> : null}
      {tab === "previsao" ? <Previsao accounts={accounts} fixedExpenses={fixedExpenses} today={today} /> : null}
      {tab === "consulta" ? <Consulta entries={entries} today={today} /> : null}
    </div>
  );
}

function Comparativo({ entries, series }: { entries: ReportEntry[]; series: MonthPoint[] }) {
  const monthKeys = useMemo(() => {
    const keys = new Set(entries.map((entry) => `${entry.date.getFullYear()}-${String(entry.date.getMonth() + 1).padStart(2, "0")}`));
    return [...keys].sort().reverse();
  }, [entries]);
  const label = (key: string) => { const [year, month] = key.split("-").map(Number); return `${monthNames[month - 1]}/${year}`; };
  const [monthA, setMonthA] = useState(monthKeys[1] || monthKeys[0] || "");
  const [monthB, setMonthB] = useState(monthKeys[0] || "");
  const parties = useMemo(() => [...new Set(entries.filter((entry) => entry.kind === "Pago" || entry.kind === "A pagar").map((entry) => entry.party))].sort((a, b) => a.localeCompare(b, "pt-BR")), [entries]);
  const [partyA, setPartyA] = useState(parties[0] || "");
  const [partyB, setPartyB] = useState(parties[1] || parties[0] || "");

  const monthTotals = (key: string) => {
    const items = entries.filter((entry) => `${entry.date.getFullYear()}-${String(entry.date.getMonth() + 1).padStart(2, "0")}` === key);
    return { aPagar: sumBy(items, "A pagar"), pago: sumBy(items, "Pago"), recebido: sumBy(items, "Recebido") };
  };
  const a = monthTotals(monthA);
  const b = monthTotals(monthB);
  const partyTotals = (party: string) => {
    const items = entries.filter((entry) => entry.party === party && (entry.kind === "Pago" || entry.kind === "A pagar"));
    return { aPagar: sumBy(items, "A pagar"), count: items.length, pago: sumBy(items, "Pago") };
  };
  const pa = partyTotals(partyA);
  const pb = partyTotals(partyB);

  return (
    <div className="space-y-4">
      <Panel hint="O que entrou contra o que saiu em cada mês do período" title="Recebido x pago">
        <BarChart points={series} series={[{ color: "#059669", key: "recebido", label: "Recebido" }, { color: "#e11d48", key: "pago", label: "Pago" }]} />
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[420px] text-left text-xs sm:text-sm">
            <thead className="text-slate-500"><tr><th className="py-1.5 font-medium">Mês</th><th className="py-1.5 font-medium">Recebido</th><th className="py-1.5 font-medium">Pago</th><th className="py-1.5 font-medium">Saldo</th></tr></thead>
            <tbody className="divide-y divide-slate-100">{series.map((point) => <tr key={point.key}><td className="py-1.5">{point.label}</td><td className="py-1.5 text-emerald-700"><SensitiveValue value={money.format(point.recebido)} /></td><td className="py-1.5 text-rose-700"><SensitiveValue value={money.format(point.pago)} /></td><td className={`py-1.5 font-semibold ${point.recebido - point.pago >= 0 ? "text-teal-700" : "text-rose-700"}`}><SensitiveValue value={money.format(point.recebido - point.pago)} /></td></tr>)}</tbody>
          </table>
        </div>
      </Panel>
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel hint="Escolha dois meses para comparar" title="Mês x mês">
          <div className="mt-3 grid grid-cols-2 gap-2">
            <select aria-label="Primeiro mês" className={fieldClass} onChange={(event) => setMonthA(event.target.value)} value={monthA}>{monthKeys.map((key) => <option key={key} value={key}>{label(key)}</option>)}</select>
            <select aria-label="Segundo mês" className={fieldClass} onChange={(event) => setMonthB(event.target.value)} value={monthB}>{monthKeys.map((key) => <option key={key} value={key}>{label(key)}</option>)}</select>
          </div>
          {monthKeys.length ? (
            <table className="mt-3 w-full text-left text-xs sm:text-sm">
              <thead className="text-slate-500"><tr><th className="py-1.5 font-medium" /><th className="py-1.5 font-medium">{monthA ? label(monthA) : "-"}</th><th className="py-1.5 font-medium">{monthB ? label(monthB) : "-"}</th><th className="py-1.5 font-medium">Variação</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {([["Pago", a.pago, b.pago], ["A pagar", a.aPagar, b.aPagar], ["Recebido", a.recebido, b.recebido]] as const).map(([name, left, right]) => (
                  <tr key={name}><td className="py-1.5 text-slate-600">{name}</td><td className="py-1.5"><SensitiveValue value={money.format(left)} /></td><td className="py-1.5"><SensitiveValue value={money.format(right)} /></td><td className="py-1.5">{name === "Recebido" ? <span className={`text-xs font-semibold ${percentChange(right, left) >= 0 ? "text-emerald-700" : "text-rose-700"}`}>{percentChange(right, left) >= 0 ? "▲" : "▼"} {Math.abs(percentChange(right, left)).toFixed(1).replace(".", ",")}%</span> : <Delta value={percentChange(right, left)} />}</td></tr>
                ))}
              </tbody>
            </table>
          ) : <p className="mt-3 text-sm text-slate-500">Ainda não há lançamentos para comparar.</p>}
        </Panel>
        <Panel hint="Compare dois fornecedores (todo o histórico)" title="Fornecedor x fornecedor">
          <div className="mt-3 grid grid-cols-2 gap-2">
            <select aria-label="Primeiro fornecedor" className={fieldClass} onChange={(event) => setPartyA(event.target.value)} value={partyA}>{parties.map((party) => <option key={party}>{party}</option>)}</select>
            <select aria-label="Segundo fornecedor" className={fieldClass} onChange={(event) => setPartyB(event.target.value)} value={partyB}>{parties.map((party) => <option key={party}>{party}</option>)}</select>
          </div>
          {parties.length ? (
            <table className="mt-3 w-full text-left text-xs sm:text-sm">
              <thead className="text-slate-500"><tr><th className="py-1.5 font-medium" /><th className="truncate py-1.5 font-medium">{partyA}</th><th className="truncate py-1.5 font-medium">{partyB}</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                <tr><td className="py-1.5 text-slate-600">Pago</td><td className="py-1.5"><SensitiveValue value={money.format(pa.pago)} /></td><td className="py-1.5"><SensitiveValue value={money.format(pb.pago)} /></td></tr>
                <tr><td className="py-1.5 text-slate-600">A pagar</td><td className="py-1.5"><SensitiveValue value={money.format(pa.aPagar)} /></td><td className="py-1.5"><SensitiveValue value={money.format(pb.aPagar)} /></td></tr>
                <tr><td className="py-1.5 text-slate-600">Total</td><td className="py-1.5 font-semibold"><SensitiveValue value={money.format(pa.pago + pa.aPagar)} /></td><td className="py-1.5 font-semibold"><SensitiveValue value={money.format(pb.pago + pb.aPagar)} /></td></tr>
                <tr><td className="py-1.5 text-slate-600">Nº de contas</td><td className="py-1.5">{pa.count}</td><td className="py-1.5">{pb.count}</td></tr>
                <tr><td className="py-1.5 text-slate-600">Valor médio</td><td className="py-1.5"><SensitiveValue value={money.format(pa.count ? (pa.pago + pa.aPagar) / pa.count : 0)} /></td><td className="py-1.5"><SensitiveValue value={money.format(pb.count ? (pb.pago + pb.aPagar) / pb.count : 0)} /></td></tr>
              </tbody>
            </table>
          ) : <p className="mt-3 text-sm text-slate-500">Ainda não há fornecedores com contas.</p>}
        </Panel>
      </div>
    </div>
  );
}

function Previsao({ accounts, fixedExpenses, today }: { accounts: AccountPayable[]; fixedExpenses: FixedExpense[]; today: Date }) {
  const buckets = useMemo(() => {
    const projected = projectFixedExpenseAccounts(fixedExpenses, accounts, today, 12);
    return forecastBuckets([...accounts.filter((item) => !item.projected), ...projected], today);
  }, [accounts, fixedExpenses, today]);
  const max = Math.max(1, ...buckets.map((bucket) => bucket.total));
  return (
    <Panel hint="Quanto vence a partir de hoje em cada prazo (acumulado). Soma parcelas lançadas e despesas fixas previstas." title="Previsão de contas a pagar">
      <div className="mt-4 space-y-2.5">
        {buckets.map((bucket) => (
          <div className="grid grid-cols-[72px_1fr_auto] items-center gap-3 text-sm" key={bucket.label}>
            <span className="font-medium text-slate-700">{bucket.label}</span>
            <div className="h-3 rounded-full bg-slate-100"><div className="h-3 rounded-full bg-cyan-600" style={{ width: `${(bucket.total / max) * 100}%` }} /></div>
            <span className="text-right"><strong><SensitiveValue value={money.format(bucket.total)} /></strong><span className="block text-[11px] text-slate-500">{bucket.count} conta(s){bucket.fixed ? ` · fixas ${compact.format(bucket.fixed)}` : ""}</span></span>
          </div>
        ))}
      </div>
    </Panel>
  );
}

function Consulta({ entries, today }: { entries: ReportEntry[]; today: Date }) {
  const [start, setStart] = useState(toInput(startOfMonth(today)));
  const [end, setEnd] = useState(toInput(endOfMonth(today)));
  const [kind, setKind] = useState<(typeof kindOptions)[number]>("Pago");
  const [origin, setOrigin] = useState<(typeof originOptions)[number]>("Todas");
  const [party, setParty] = useState("Todos");
  const [store, setStore] = useState("Todas");
  const [category, setCategory] = useState("Todas");
  const [order, setOrder] = useState<QuickSortValue>("recent");
  const options = (values: string[]) => [...new Set(values)].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const parties = options(entries.map((entry) => entry.party));
  const stores = options(entries.map((entry) => entry.store));
  const categories = options(entries.map((entry) => entry.category));
  const monthChoices = useMemo(() => [...new Set(entries.map((entry) => `${entry.date.getFullYear()}-${String(entry.date.getMonth() + 1).padStart(2, "0")}`))].sort().reverse(), [entries]);

  // Cálculo simples e barato: sem memo para o React Compiler otimizar sozinho.
  const from = fromInput(start) || new Date(0);
  const to = fromInput(end, true) || new Date(8640000000000000);
  const result = (() => {
    return entries
      .filter((entry) => inRange(entry.date, from, to))
      .filter((entry) => kind === "Todos" || entry.kind === kind)
      .filter((entry) => origin === "Todas" || entry.origin === origin)
      .filter((entry) => party === "Todos" || entry.party === party)
      .filter((entry) => store === "Todas" || entry.store === store)
      .filter((entry) => category === "Todas" || entry.category === category)
      .toSorted((a, b) => {
        if (order === "high" || order === "low") return order === "high" ? b.amount - a.amount : a.amount - b.amount;
        return order === "recent" ? b.date.getTime() - a.date.getTime() : a.date.getTime() - b.date.getTime();
      });
  })();
  const totalValue = result.reduce((sum, entry) => sum + entry.amount, 0);

  function pickMonth(key: string) {
    if (!key) return;
    const [year, month] = key.split("-").map(Number);
    setStart(toInput(new Date(year, month - 1, 1)));
    setEnd(toInput(new Date(year, month, 0)));
  }

  function exportResult() {
    downloadCsv(`consulta-${start}-a-${end}.csv`, [["Data", "Tipo", "Origem", "Fornecedor/Pagador", "Descrição", "Loja", "Categoria", "Valor"], ...result.map((entry) => [formatDate(entry.date), entry.kind, entry.origin, entry.party, entry.description, entry.store, entry.category, money.format(entry.amount)]), [], ["", "", "", "", "", "", "Total", money.format(totalValue)]]);
  }

  return (
    <Panel hint="Monte o extrato que precisar: período, tipo, origem, fornecedor, loja e categoria." title="Consulta de lançamentos">
      <div className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-4">
        <label className="text-xs font-medium text-slate-600">Mês<select className={fieldClass} onChange={(event) => pickMonth(event.target.value)} value=""><option value="">Escolher mês…</option>{monthChoices.map((key) => { const [y, m] = key.split("-").map(Number); return <option key={key} value={key}>{monthNames[m - 1]}/{y}</option>; })}</select></label>
        <label className="text-xs font-medium text-slate-600">De<input className={fieldClass} onChange={(event) => setStart(event.target.value)} type="date" value={start} /></label>
        <label className="text-xs font-medium text-slate-600">Até<input className={fieldClass} onChange={(event) => setEnd(event.target.value)} type="date" value={end} /></label>
        <label className="text-xs font-medium text-slate-600">O quê<select className={fieldClass} onChange={(event) => setKind(event.target.value as typeof kind)} value={kind}>{kindOptions.map((item) => <option key={item}>{item}</option>)}</select></label>
        <label className="text-xs font-medium text-slate-600">Origem<select className={fieldClass} onChange={(event) => setOrigin(event.target.value as typeof origin)} value={origin}>{originOptions.map((item) => <option key={item}>{item}</option>)}</select></label>
        <label className="text-xs font-medium text-slate-600">Fornecedor/Pagador<select className={fieldClass} onChange={(event) => setParty(event.target.value)} value={party}><option>Todos</option>{parties.map((item) => <option key={item}>{item}</option>)}</select></label>
        <label className="text-xs font-medium text-slate-600">Loja<select className={fieldClass} onChange={(event) => setStore(event.target.value)} value={store}><option>Todas</option>{stores.map((item) => <option key={item}>{item}</option>)}</select></label>
        <label className="text-xs font-medium text-slate-600">Categoria<select className={fieldClass} onChange={(event) => setCategory(event.target.value)} value={category}><option>Todas</option>{categories.map((item) => <option key={item}>{item}</option>)}</select></label>
      </div>
      <QuickSort className="mt-3" onChange={setOrder} value={order} />
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-md bg-slate-50 px-4 py-3">
        <p className="text-sm text-slate-700"><strong>{result.length}</strong> lançamento(s) · Total <strong className="text-slate-950"><SensitiveValue value={money.format(totalValue)} /></strong></p>
        <button className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-50" disabled={!result.length} onClick={exportResult} type="button"><Download size={15} />Exportar</button>
      </div>
      <div className="mt-3 max-h-[520px] overflow-auto rounded-md border border-slate-200">
        {result.length ? (
          <table className="w-full min-w-[640px] text-left text-xs sm:text-sm">
            <thead className="sticky top-0 bg-slate-50 text-slate-600"><tr><th className="px-3 py-2 font-medium">Data</th><th className="px-3 py-2 font-medium">Tipo</th><th className="px-3 py-2 font-medium">Fornecedor/Pagador</th><th className="px-3 py-2 font-medium">Origem</th><th className="px-3 py-2 font-medium">Loja</th><th className="px-3 py-2 text-right font-medium">Valor</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {result.map((entry) => <tr key={entry.id}><td className="px-3 py-2">{formatDate(entry.date)}</td><td className="px-3 py-2">{entry.kind}</td><td className="px-3 py-2"><span className="font-medium text-slate-900">{entry.party}</span>{entry.description ? <span className="block text-[11px] text-slate-500">{entry.description}</span> : null}</td><td className="px-3 py-2 text-slate-600">{entry.origin}</td><td className="px-3 py-2 text-slate-600">{entry.store}</td><td className="px-3 py-2 text-right font-semibold"><SensitiveValue value={money.format(entry.amount)} /></td></tr>)}
            </tbody>
          </table>
        ) : <p className="px-4 py-8 text-center text-sm text-slate-500">Nenhum lançamento com esses filtros.</p>}
      </div>
    </Panel>
  );
}
