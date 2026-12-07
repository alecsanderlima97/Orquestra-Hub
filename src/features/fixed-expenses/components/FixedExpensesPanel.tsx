import { Bell, CalendarClock, Pencil, Plus, Trash2, X } from "lucide-react";
import { useState } from "react";
import { DEFAULT_LIST_LIMIT, ListVisibilityToggle } from "@/components/ui/ListVisibilityToggle";
import { SensitiveValue } from "@/components/ui/PrivacyContext";
import { SelectField } from "@/components/ui/SelectField";
import { TextField } from "@/components/ui/TextField";
import { formatBRL, parseBRL, todaySaoPaulo, toTitleCaseBR } from "@/lib/formatters/br";
import type { FixedExpense } from "../types/fixedExpenseTypes";

const money = new Intl.NumberFormat("pt-BR", { currency: "BRL", style: "currency" });

export type FixedExpenseForm = {
  alertDays: string;
  amount: string;
  category: string;
  dueDay: string;
  name: string;
  payee: string;
  store: string;
};

export function FixedExpensesPanel({
  canWrite = true,
  error = "",
  expenses,
  form,
  onChange,
  onDelete,
  onEdit,
  onSubmit,
  storeOptions,
}: {
  canWrite?: boolean;
  error?: string;
  expenses: FixedExpense[];
  form: FixedExpenseForm;
  onChange: (form: FixedExpenseForm) => void;
  onDelete?: (expense: FixedExpense) => void;
  onEdit?: (expense: FixedExpense) => void;
  onSubmit: () => void;
  storeOptions: string[];
}) {
  const [showForm, setShowForm] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [search, setSearch] = useState("");
  const term = search.toLocaleLowerCase("pt-BR").trim();
  const matchedExpenses = term ? expenses.filter((expense) => [expense.name, expense.payee, expense.category, expense.store].some((value) => (value || "").toLocaleLowerCase("pt-BR").includes(term))) : expenses;
  const visibleExpenses = showAll || term ? matchedExpenses : matchedExpenses.slice(0, DEFAULT_LIST_LIMIT);
  const activeExpenses = expenses.filter((expense) => expense.active !== false);
  const totalMonthly = activeExpenses.reduce((total, expense) => total + parseBRL(expense.amount), 0);
  const totalYearly = totalMonthly * 12;
  const nextExpense = activeExpenses
    .toSorted((a, b) => {
      const today = todaySaoPaulo();
      const day = today.getDate();
      const nextA = a.dueDay >= day ? a.dueDay : a.dueDay + 31;
      const nextB = b.dueDay >= day ? b.dueDay : b.dueDay + 31;
      return nextA - nextB;
    })[0];
  const largestExpense = activeExpenses.toSorted((a, b) => parseBRL(b.amount) - parseBRL(a.amount))[0];

  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
        <article className="motion-card rounded-lg border border-cyan-100 bg-cyan-50/70 p-4">
          <p className="text-xs font-semibold uppercase text-cyan-800">Total mensal ativo</p>
          <strong className="mt-2 block text-2xl text-slate-950"><SensitiveValue value={money.format(totalMonthly)} /></strong>
        </article>
        <article className="motion-card rounded-lg border border-amber-100 bg-amber-50/70 p-4" title="Projecao de 12 meses considerando as recorrencias fixas ativas de hoje.">
          <p className="text-xs font-semibold uppercase text-amber-800">Total anual estimado</p>
          <strong className="mt-2 block text-2xl text-slate-950"><SensitiveValue value={money.format(totalYearly)} /></strong>
        </article>
        <article className="motion-card rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold uppercase text-slate-500">Recorrências ativas</p>
          <strong className="mt-2 block text-2xl text-slate-950">{activeExpenses.length}</strong>
        </article>
        <article className="motion-card rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold uppercase text-slate-500">Próximo vencimento</p>
          <strong className="mt-2 block text-base text-slate-950">{nextExpense ? `${nextExpense.name} - dia ${nextExpense.dueDay}` : "Nenhum"}</strong>
        </article>
        <article className="motion-card rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold uppercase text-slate-500">Maior despesa</p>
          <strong className="mt-2 block text-base text-slate-950"><SensitiveValue value={largestExpense ? `${largestExpense.name} - ${largestExpense.amount}` : "Nenhuma"} /></strong>
        </article>
      </div>
      {canWrite ? (
        <div>
          <div className="flex justify-end">
            <button className="inline-flex h-11 items-center gap-2 rounded-md bg-slate-950 px-4 text-sm font-semibold text-white hover:bg-slate-800" onClick={() => setShowForm((current) => !current)} type="button">
              {showForm ? <X size={18} /> : <Plus size={18} />}
              {showForm ? "Cancelar lançamento" : "Cadastrar nova despesa"}
            </button>
          </div>
          {showForm ? <div className="mt-4 grid gap-4 rounded-lg border border-cyan-200 bg-cyan-50/30 p-5 shadow-[0_0_18px_rgba(34,211,238,0.12)] md:grid-cols-2 xl:grid-cols-4">
          <TextField label="Despesa" onBlur={() => onChange({ ...form, name: toTitleCaseBR(form.name) })} onChange={(event) => onChange({ ...form, name: event.target.value })} placeholder="Ex.: Aluguel" value={form.name} />
          <TextField label="Categoria" onBlur={() => onChange({ ...form, category: toTitleCaseBR(form.category) })} onChange={(event) => onChange({ ...form, category: event.target.value })} placeholder="Ex.: Estrutura" value={form.category} />
          <TextField label="Favorecido" onBlur={() => onChange({ ...form, payee: toTitleCaseBR(form.payee) })} onChange={(event) => onChange({ ...form, payee: event.target.value })} placeholder="Nome ou empresa" value={form.payee} />
          <SelectField label="Loja" onChange={(store) => onChange({ ...form, store })} options={storeOptions} value={form.store} />
          <TextField label="Valor mensal" onChange={(event) => onChange({ ...form, amount: formatBRL(event.target.value) })} placeholder="R$ 0,00" value={form.amount} />
          <TextField label="Dia do vencimento" onChange={(event) => onChange({ ...form, dueDay: event.target.value })} placeholder="10" type="number" value={form.dueDay} />
          <TextField label="Alertar com antecedencia" onChange={(event) => onChange({ ...form, alertDays: event.target.value })} placeholder="5" type="number" value={form.alertDays} />
          <button className="mt-7 h-11 rounded-md bg-slate-950 px-4 text-sm font-semibold text-white" onClick={onSubmit} type="button">Cadastrar recorrencia</button>
          {error ? <p className="rounded-md bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700 md:col-span-2 xl:col-span-4">{error}</p> : null}
          </div> : null}
        </div>
      ) : null}
      <div className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm sm:p-5">
        <TextField label="Buscar despesa" onChange={(event) => setSearch(event.target.value)} placeholder="Nome, favorecido, categoria ou loja" type="search" value={search} />
        {term && !matchedExpenses.length ? <p className="mt-2 text-sm text-slate-500">Nenhuma despesa encontrada.</p> : null}
      </div>
      <div className={showAll && expenses.length > DEFAULT_LIST_LIMIT ? "max-h-[680px] overflow-y-auto pr-1" : ""}>
        <div className="divide-y divide-slate-100 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm sm:hidden">
          {visibleExpenses.map((item) => (
            <article className="px-3 py-2.5" key={item.id}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-semibold text-slate-950">{item.name}<span className="ml-1.5 inline-block rounded border border-cyan-200 bg-cyan-50 px-1.5 py-px align-middle text-[10px] font-semibold text-cyan-800">{item.category}</span></h3>
                  <p className="mt-0.5 truncate text-xs text-slate-500">Dia {item.dueDay} · {[item.payee, item.store].filter(Boolean).join(" · ")}</p>
                </div>
                <span className="shrink-0 text-sm font-semibold text-slate-950">{item.amount}</span>
              </div>
              <div className="mt-2 flex items-center justify-between gap-2">
                <span className="flex items-center gap-1 text-[11px] text-amber-800"><Bell size={12} />Alerta {item.alertDays} dia(s) antes</span>
                {canWrite ? (
                  <div className="flex gap-1.5">
                    <button aria-label="Editar despesa fixa" className="rounded-md border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-amber-50 hover:text-amber-800" onClick={() => onEdit?.(item)} title="Editar esta despesa fixa" type="button"><Pencil size={15} /></button>
                    <button aria-label="Excluir recorrência" className="rounded-md border border-slate-200 bg-white p-1.5 text-rose-600 hover:bg-rose-50" onClick={() => onDelete?.(item)} title="Excluir esta recorrência sem apagar lançamentos antigos" type="button"><Trash2 size={15} /></button>
                  </div>
                ) : null}
              </div>
            </article>
          ))}
        </div>
        <div className="hidden gap-3 sm:grid md:grid-cols-2 xl:grid-cols-3">
          {visibleExpenses.map((item) => (
        <article className="motion-card rounded-lg border border-slate-200 bg-white p-5 shadow-sm" key={item.id}>
            <div className="flex justify-between gap-3">
              <div>
                <span className="text-xs font-semibold uppercase text-cyan-700">{item.category}</span>
                <h3 className="mt-1 font-semibold">{item.name}</h3>
                <p className="text-sm text-slate-500">{item.payee} - {item.store}</p>
              </div>
              <div className="flex items-start gap-2">
                <CalendarClock className="text-slate-400" size={20} />
                {canWrite ? (
                  <div className="flex gap-1">
                    <button aria-label="Editar despesa fixa" className="rounded-md border border-slate-200 p-2 text-slate-600 hover:bg-amber-50 hover:text-amber-800" onClick={() => onEdit?.(item)} title="Editar esta despesa fixa" type="button"><Pencil size={16} /></button>
                    <button aria-label="Excluir recorrência" className="rounded-md border border-slate-200 p-2 text-rose-600 hover:bg-rose-50" onClick={() => onDelete?.(item)} title="Excluir esta recorrência sem apagar lançamentos antigos" type="button"><Trash2 size={16} /></button>
                  </div>
                ) : null}
              </div>
            </div>
            <strong className="mt-4 block text-lg">{item.amount}</strong>
            <div className="mt-3 flex items-center gap-2 text-xs text-amber-800"><Bell size={14} />Vence todo dia {item.dueDay}; alerta {item.alertDays} dia(s) antes</div>
            </article>
          ))}
        </div>
      </div>
      {term ? null : <ListVisibilityToggle expanded={showAll} onToggle={() => setShowAll((current) => !current)} total={expenses.length} />}
    </div>
  );
}
