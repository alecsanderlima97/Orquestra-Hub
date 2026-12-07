"use client";

import { CollapsiblePanel } from "@/components/ui/CollapsiblePanel";
import { SensitiveValue } from "@/components/ui/PrivacyContext";
import type { AccountPayable } from "@/features/accounts-payable/types/accountPayableTypes";
import type { AccountReceivable } from "@/features/accounts-receivable/types/accountReceivableTypes";
import type { FixedExpense } from "@/features/fixed-expenses/types/fixedExpenseTypes";
import type { Purchase } from "@/features/purchases/types/purchaseTypes";
import { parseBRL, todaySaoPaulo } from "@/lib/formatters/br";
import { forecastBuckets, parseAnyDate, receivableBuckets, type ForecastBucket } from "../utils/reportData";

const money = new Intl.NumberFormat("pt-BR", { currency: "BRL", style: "currency" });
const brl = (value: number) => money.format(value);

function Wrap({ children, description, storageKey, title }: { children: React.ReactNode; description: string; storageKey: string; title: string }) {
  return <div className="mb-4"><CollapsiblePanel description={description} eyebrow="Resumo" storageKey={storageKey} title={title}>{children}</CollapsiblePanel></div>;
}

function Stat({ label, tone = "text-slate-950", value, hint }: { label: string; tone?: string; value: number; hint?: string }) {
  return <div className="rounded-md border border-slate-200 px-3 py-2"><p className="text-xs text-slate-500">{label}</p><SensitiveValue className={`text-sm font-semibold ${tone}`} showToggle={false} value={brl(value)} />{hint ? <p className="text-[11px] text-slate-500">{hint}</p> : null}</div>;
}

function Buckets({ buckets }: { buckets: ForecastBucket[] }) {
  return <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">{buckets.map((bucket) => <div className="rounded-md border border-slate-200 px-3 py-2" key={bucket.label}><p className="text-xs text-slate-500">{bucket.label}</p><SensitiveValue className="text-sm font-semibold text-slate-950" showToggle={false} value={brl(bucket.total)} /><p className="text-[11px] text-slate-500">{bucket.count} conta(s){bucket.fixed ? ` · fixas ${brl(bucket.fixed)}` : ""}</p></div>)}</div>;
}

function isOverdue(dueDate: string, today: Date) {
  const due = parseAnyDate(dueDate);
  return due ? due.getTime() < today.getTime() : false;
}

export function SuppliersSummary({ accounts, purchases }: { accounts: AccountPayable[]; purchases: Purchase[] }) {
  const map = new Map<string, { bought: number; count: number; installments: number; open: number; biggest: number }>();
  const row = (name: string) => map.get(name) || { biggest: 0, bought: 0, count: 0, installments: 0, open: 0 };
  purchases.forEach((purchase) => { const item = row(purchase.supplier); const total = parseBRL(purchase.total); map.set(purchase.supplier, { ...item, biggest: Math.max(item.biggest, total), bought: item.bought + total, count: item.count + 1, installments: item.installments + (purchase.installments || 1) }); });
  accounts.filter((account) => !account.projected && account.status !== "Pago").forEach((account) => { const item = row(account.supplier); map.set(account.supplier, { ...item, open: item.open + parseBRL(account.amount) }); });
  const ranking = [...map.entries()].map(([name, data]) => ({ name, ...data })).toSorted((a, b) => b.bought - a.bought || b.open - a.open).slice(0, 10);
  return <Wrap description="Quem mais vende para você, compras, parcelas e quanto falta pagar." storageKey="summary-suppliers-open" title="Ranking de fornecedores">
    {ranking.length ? <ol className="divide-y divide-slate-100">{ranking.map((item, index) => <li className="flex items-start justify-between gap-3 py-2" key={item.name}><div className="min-w-0"><p className="truncate text-sm font-semibold text-slate-950">{index + 1}. {item.name}</p><p className="text-xs text-slate-500">{item.count ? <>{item.count} compra(s) · {item.installments} parcela(s) · maior <SensitiveValue showToggle={false} value={brl(item.biggest)} /></> : "Só contas lançadas, sem compra"}</p></div><div className="shrink-0 text-right"><SensitiveValue className="text-sm font-semibold text-slate-950" showToggle={false} value={brl(item.bought)} /><p className="text-[11px] text-amber-700">falta <SensitiveValue showToggle={false} value={brl(item.open)} /></p></div></li>)}</ol> : <p className="text-sm text-slate-500">Nenhuma compra lançada ainda.</p>}
  </Wrap>;
}

export function PayablesSummary({ accounts, projected }: { accounts: AccountPayable[]; projected: AccountPayable[] }) {
  const today = todaySaoPaulo();
  const real = accounts.filter((account) => !account.projected);
  const paidMonth = real.filter((account) => account.status === "Pago").filter((account) => { const date = parseAnyDate(account.paidAt) || parseAnyDate(account.dueDate); return date ? date.getMonth() === today.getMonth() && date.getFullYear() === today.getFullYear() : false; }).reduce((total, account) => total + parseBRL(account.amount), 0);
  const overdue = real.filter((account) => account.status !== "Pago" && isOverdue(account.dueDate, today)).reduce((total, account) => total + parseBRL(account.amount), 0);
  const buckets = forecastBuckets([...real, ...projected], today);
  return <Wrap description="Quanto vence em cada faixa de prazo (não acumula). Inclui as despesas fixas previstas de cada mês." storageKey="summary-payables-open" title="Vencimentos por prazo">
    <div className="grid grid-cols-2 gap-2"><Stat label="Pago neste mês" tone="text-emerald-700" value={paidMonth} /><Stat label="Atrasado" tone="text-rose-700" value={overdue} /></div>
    <Buckets buckets={buckets} />
  </Wrap>;
}

export function ReceivablesSummary({ receivables }: { receivables: AccountReceivable[] }) {
  const today = todaySaoPaulo();
  const active = receivables.filter((item) => item.status !== "Cancelado");
  const received = active.reduce((total, item) => total + parseBRL(item.receivedAmount || "R$ 0,00"), 0);
  const overdue = active.filter((item) => item.status !== "Recebido" && isOverdue(item.dueDate, today)).reduce((total, item) => total + parseBRL(item.remainingAmount || item.amount), 0);
  return <Wrap description="O que já entrou, o que está atrasado e o que entra em cada prazo." storageKey="summary-receivables-open" title="Recebimentos por prazo">
    <div className="grid grid-cols-2 gap-2"><Stat label="Recebido (total)" tone="text-emerald-700" value={received} /><Stat label="Atrasado" tone="text-rose-700" value={overdue} /></div>
    <Buckets buckets={receivableBuckets(active, today)} />
  </Wrap>;
}

export function FixedExpensesSummary({ accounts, expenses }: { accounts: AccountPayable[]; expenses: FixedExpense[] }) {
  const monthly = expenses.reduce((total, item) => total + parseBRL(item.amount), 0);
  const today = todaySaoPaulo();
  const start = new Date(today.getFullYear(), today.getMonth() - 2, 1);
  const end = new Date(today.getFullYear(), today.getMonth() + 1, 0);
  const others = accounts.filter((account) => !account.projected && !account.fixedExpenseId).filter((account) => { const due = parseAnyDate(account.dueDate); return due ? due >= start && due <= end : false; }).reduce((total, account) => total + parseBRL(account.amount), 0) / 3;
  const weight = monthly + others ? Math.round((monthly / (monthly + others)) * 100) : 0;
  const byCategory = new Map<string, number>();
  expenses.forEach((item) => byCategory.set(item.category || "Sem categoria", (byCategory.get(item.category || "Sem categoria") || 0) + parseBRL(item.amount)));
  const ranking = [...byCategory.entries()].toSorted((a, b) => b[1] - a[1]);
  return <Wrap description="Total por mês e por ano, ranking por categoria e quanto pesam nos gastos." storageKey="summary-fixed-open" title="Despesas fixas por categoria">
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3"><Stat label="Por mês" value={monthly} /><Stat label="Por ano" value={monthly * 12} /><div className="rounded-md border border-slate-200 px-3 py-2"><p className="text-xs text-slate-500">Peso no mês</p><p className="text-sm font-semibold text-slate-950">{weight}%</p><p className="text-[11px] text-slate-500">dos gastos do mês (média de 3 meses)</p></div></div>
    {ranking.length ? <ul className="mt-3 space-y-2">{ranking.map(([category, value]) => <li key={category}><div className="flex justify-between text-sm"><span>{category}</span><SensitiveValue className="font-semibold" showToggle={false} value={brl(value)} /></div><div className="mt-1 h-1.5 rounded-full bg-slate-100"><div className="h-1.5 rounded-full bg-cyan-600" style={{ width: `${monthly ? (value / monthly) * 100 : 0}%` }} /></div></li>)}</ul> : null}
  </Wrap>;
}
