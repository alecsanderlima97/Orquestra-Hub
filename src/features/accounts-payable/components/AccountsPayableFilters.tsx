import { SelectField } from "@/components/ui/SelectField";
import { TextField } from "@/components/ui/TextField";
import type { AccountPayable } from "../types/accountPayableTypes";

export type AccountFilters = {
  month: string;
  search?: string;
  status: "Todos" | AccountPayable["status"];
  store: string;
  supplier: string;
};

const monthNames = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

export const monthFilterAll = "Todos os meses";
export const monthFilterThisMonth = "Este mês";
export const monthFilterUpcoming = "Próximos meses";
/** Janelas a partir de hoje (inclui hoje). */
export const dayWindowFilters: Record<string, number> = { "Próximos 7 dias": 7, "Próximos 15 dias": 15, "Próximos 30 dias": 30 };

/** "10/12/2026" -> "Dezembro/2026" */
export function monthLabelFromDueDate(dueDate: string) {
  const [, month, year] = dueDate.split("/").map(Number);
  if (!month || !year) return "";
  return `${monthNames[month - 1]}/${year}`;
}

function monthKey(dueDate: string) {
  const [, month, year] = dueDate.split("/").map(Number);
  return year * 100 + month;
}

/** Filtra pela opção escolhida; `now` define o mês atual. */
export function matchesMonthFilter(dueDate: string, filter: string, now = new Date()) {
  if (!filter || filter === monthFilterAll) return true;
  const current = now.getFullYear() * 100 + now.getMonth() + 1;
  const key = monthKey(dueDate);
  if (filter === monthFilterThisMonth) return key === current;
  if (filter === monthFilterUpcoming) return key > current;
  if (dayWindowFilters[filter]) {
    const [day, month, year] = dueDate.split("/").map(Number);
    if (!day || !month || !year) return false;
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const due = new Date(year, month - 1, day).getTime();
    return due >= start && due <= start + dayWindowFilters[filter] * 86400000;
  }
  return monthLabelFromDueDate(dueDate) === filter;
}

/** Meses que têm contas, em ordem cronológica. */
export function monthOptionsFromAccounts(dueDates: string[]) {
  const unique = new Map<number, string>();
  dueDates.forEach((dueDate) => {
    const label = monthLabelFromDueDate(dueDate);
    if (label) unique.set(monthKey(dueDate), label);
  });
  return [...unique.entries()].sort(([a], [b]) => a - b).map(([, label]) => label);
}

export function AccountsPayableFilters({
  filters,
  monthOptions,
  onChange,
  storeOptions,
  supplierOptions,
}: {
  filters: AccountFilters;
  monthOptions: string[];
  onChange: (filters: AccountFilters) => void;
  storeOptions: string[];
  supplierOptions: string[];
}) {
  return (
    <div className="mb-4 grid grid-cols-2 gap-2 rounded-lg border border-slate-200 bg-white p-3 shadow-sm sm:gap-4 sm:p-5 xl:grid-cols-4">
      <div className="col-span-2 xl:col-span-4">
        <TextField
          label="Buscar"
          onChange={(event) => onChange({ ...filters, search: event.target.value })}
          placeholder="Fornecedor, NF, loja ou categoria"
          type="search"
          value={filters.search || ""}
        />
      </div>
      <SelectField
        label="Mês"
        onChange={(month) => onChange({ ...filters, month })}
        options={[monthFilterAll, ...Object.keys(dayWindowFilters), monthFilterThisMonth, monthFilterUpcoming, ...monthOptions]}
        value={filters.month}
      />
      <SelectField
        label="Status"
        onChange={(status) => onChange({ ...filters, status: status as AccountFilters["status"] })}
        options={["Todos", "Aberto", "Atrasado", "Pago"]}
        value={filters.status}
      />
      <SelectField
        label="Loja"
        onChange={(store) => onChange({ ...filters, store })}
        options={["Todas", ...storeOptions]}
        value={filters.store}
      />
      <SelectField
        label="Fornecedor"
        onChange={(supplier) => onChange({ ...filters, supplier })}
        options={["Todos", ...supplierOptions]}
        value={filters.supplier}
      />
    </div>
  );
}
