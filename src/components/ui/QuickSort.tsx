"use client";

import { ArrowDownUp } from "lucide-react";

/** near = data mais próxima de hoje primeiro; far = mais distante primeiro. */
export type QuickSortValue = "near" | "far" | "high" | "low";

const invert: Record<QuickSortValue, QuickSortValue> = { far: "near", high: "low", low: "high", near: "far" };

function startOfToday() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
}

/** Ordena pela escolha rápida. Retorna a lista original quando nenhuma escolha está ativa. */
export function applyQuickSort<T>(items: T[], mode: QuickSortValue | null, getTime: (item: T) => number, getAmount: (item: T) => number) {
  if (!mode) return items;
  if (mode === "high" || mode === "low") return items.toSorted((a, b) => (mode === "high" ? getAmount(b) - getAmount(a) : getAmount(a) - getAmount(b)));
  const today = startOfToday();
  return items.toSorted((a, b) => {
    const diff = Math.abs(getTime(a) - today) - Math.abs(getTime(b) - today);
    return mode === "near" ? diff : -diff;
  });
}

/** Data (mais próximos ↔ mais distantes pela setinha) e valor. Igual no celular e no computador. */
export function QuickSort({ className = "", onChange, value }: { className?: string; onChange: (value: QuickSortValue) => void; value: QuickSortValue | null }) {
  const byDate = value === "near" || value === "far";
  const chip = (active: boolean) => `shrink-0 rounded-full border px-2.5 py-1 text-xs font-semibold transition ${active ? "border-slate-950 bg-slate-950 text-white" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"}`;
  return (
    <div aria-label="Ordenar lista" className={`flex items-center gap-1.5 overflow-x-auto ${className}`} role="group">
      <button aria-label="Inverter ordem" className="flex size-7 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 hover:bg-slate-50" onClick={() => onChange(value ? invert[value] : "near")} title="Inverter ordem" type="button"><ArrowDownUp size={14} /></button>
      <button aria-pressed={byDate} className={chip(byDate)} onClick={() => onChange("near")} type="button">{value === "far" ? "Mais distantes" : "Mais próximos"}</button>
      <button aria-pressed={value === "high"} className={chip(value === "high")} onClick={() => onChange("high")} type="button">Maior valor</button>
      <button aria-pressed={value === "low"} className={chip(value === "low")} onClick={() => onChange("low")} type="button">Menor valor</button>
    </div>
  );
}
