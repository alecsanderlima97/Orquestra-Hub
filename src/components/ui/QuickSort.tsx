"use client";

import { ArrowDownUp } from "lucide-react";

export type QuickSortValue = "recent" | "old" | "high" | "low";

const options: { label: string; value: QuickSortValue }[] = [
  { label: "Recentes", value: "recent" },
  { label: "Antigos", value: "old" },
  { label: "Maior valor", value: "high" },
  { label: "Menor valor", value: "low" },
];

/** Ordenação rápida em um toque (funciona igual no celular e no computador). */
export function QuickSort({ className = "", onChange, value }: { className?: string; onChange: (value: QuickSortValue) => void; value: QuickSortValue | null }) {
  return (
    <div aria-label="Ordenar lista" className={`flex items-center gap-1.5 overflow-x-auto ${className}`} role="group">
      <ArrowDownUp aria-hidden="true" className="shrink-0 text-slate-400" size={14} />
      {options.map((option) => (
        <button aria-pressed={value === option.value} className={`shrink-0 rounded-full border px-2.5 py-1 text-xs font-semibold transition ${value === option.value ? "border-slate-950 bg-slate-950 text-white" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"}`} key={option.value} onClick={() => onChange(option.value)} type="button">{option.label}</button>
      ))}
    </div>
  );
}

/** Converte a escolha rápida em chave + direção, usando a data própria de cada lista. */
export function quickSortToSort<K extends string>(value: QuickSortValue, dateKey: K, amountKey: K): { direction: "asc" | "desc"; key: K } {
  if (value === "recent") return { direction: "desc", key: dateKey };
  if (value === "old") return { direction: "asc", key: dateKey };
  return { direction: value === "high" ? "desc" : "asc", key: amountKey };
}

export function sortToQuickSort(sort: { direction: string; key: string }, dateKey: string, amountKey: string): QuickSortValue | null {
  if (sort.key === dateKey) return sort.direction === "desc" ? "recent" : "old";
  if (sort.key === amountKey) return sort.direction === "desc" ? "high" : "low";
  return null;
}
