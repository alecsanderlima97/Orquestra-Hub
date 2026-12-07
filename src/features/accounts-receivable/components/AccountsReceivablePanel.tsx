"use client";

import { applyQuickSort, QuickSort, type QuickSortValue } from "@/components/ui/QuickSort";
import { AlertTriangle, CheckCircle2, Download, Paperclip, Pencil, Plus, RotateCcw, Trash2, X } from "lucide-react";
import { useMemo, useState } from "react";
import { CollapsiblePanel } from "@/components/ui/CollapsiblePanel";
import { DEFAULT_LIST_LIMIT, ListVisibilityToggle } from "@/components/ui/ListVisibilityToggle";
import { SensitiveValue } from "@/components/ui/PrivacyContext";
import { SortableHeader, type SortDirection } from "@/components/ui/SortableHeader";
import type { AccountReceivable, AccountReceivableForm, AccountReceivableStatus } from "../types/accountReceivableTypes";
import { brCurrencyFormatter, formatBRL, formatDocument, formatPhone, parseBRL, parseDateBR, toTitleCaseBR, toTitleCaseTypingBR, todaySaoPaulo } from "@/lib/formatters/br";

const statusOptions: AccountReceivableStatus[] = ["A receber", "Recebido parcialmente", "Recebido", "Atrasado", "Cancelado", "Renegociado"];
const statusStyles: Record<AccountReceivableStatus, string> = {
  "A receber": "bg-cyan-50 text-cyan-800",
  "Recebido parcialmente": "bg-amber-50 text-amber-800",
  Recebido: "bg-emerald-50 text-emerald-800",
  Atrasado: "bg-rose-50 text-rose-800",
  Cancelado: "bg-slate-100 text-slate-600",
  Renegociado: "bg-violet-50 text-violet-800",
};

function emptyForm(): AccountReceivableForm {
  return { amount: "R$ 0,00", categoryName: "", description: "", dueDate: "", installmentDueDates: [""], installments: "1", invoiceNumber: "", issueDate: "", notes: "", payerDocument: "", payerEmail: "", payerName: "", payerPhone: "", paymentMethod: "", recurring: false, store: "" };
}

function effectiveStatus(account: AccountReceivable): AccountReceivableStatus {
  if (account.status === "A receber" && parseDateBR(account.dueDate).getTime() < todaySaoPaulo().getTime()) return "Atrasado";
  return account.status;
}

function nextMonthDate(value: string, index: number) {
  if (!value) return "";
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1 + index, Math.min(day, 28));
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function inputDateTimestamp(value: string) {
  if (!value) return null;
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day).getTime();
}

function csvCell(value: string | number) { return `"${String(value).replace(/"/g, '""')}"`; }

export function AccountsReceivablePanel({ accounts, canWrite, categories, categoryError, error, onCreate, onCreateCategory, onDelete, onMarkReceived, onReceiptSelected, onUpdate, storeOptions }: { accounts: AccountReceivable[]; canWrite: boolean; categories: string[]; categoryError?: string; error?: string; onCreate: (form: AccountReceivableForm) => Promise<void>; onCreateCategory?: (name: string) => Promise<{ name: string } | null>; onDelete?: (account: AccountReceivable) => void; onMarkReceived?: (account: AccountReceivable) => void; onReceiptSelected?: (account: AccountReceivable, file: File) => void; onUpdate?: (account: AccountReceivable, form: AccountReceivableForm) => Promise<void>; storeOptions: string[] }) {
  const [form, setForm] = useState<AccountReceivableForm>(emptyForm);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<AccountReceivable | null>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"Todos" | AccountReceivableStatus>("Todos");
  const [store, setStore] = useState("Todas");
  const [category, setCategory] = useState("Todas");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [showAll, setShowAll] = useState(false);
  const [showAllAlerts, setShowAllAlerts] = useState(false);
  const [saving, setSaving] = useState(false);
  const [localError, setLocalError] = useState("");
  const [newCategoryName, setNewCategoryName] = useState("");
  const [sort, setSort] = useState<{ direction: SortDirection; key: "amount" | "dueDate" | "payerName" | "status" }>({ direction: "asc", key: "dueDate" });
  const [quick, setQuick] = useState<QuickSortValue | null>("near");
  const updateForm = (changes: Partial<AccountReceivableForm>) => setForm((current) => ({ ...current, ...changes }));

  const filtered = useMemo(() => applyQuickSort(accounts.filter((item) => {
    const currentStatus = effectiveStatus(item);
    const text = `${item.payerName} ${item.description} ${item.invoiceNumber || ""} ${item.categoryName || ""}`.toLocaleLowerCase("pt-BR");
    const dueDate = parseDateBR(item.dueDate).getTime();
    const from = inputDateTimestamp(dateFrom);
    const to = inputDateTimestamp(dateTo);
    return (!search.trim() || text.includes(search.trim().toLocaleLowerCase("pt-BR"))) && (status === "Todos" || currentStatus === status) && (store === "Todas" || item.store === store) && (category === "Todas" || item.categoryName === category) && (from === null || dueDate >= from) && (to === null || dueDate <= to);
  }).toSorted((a, b) => {
    const left = sort.key === "amount" ? parseBRL(a.amount) : sort.key === "dueDate" ? parseDateBR(a.dueDate).getTime() : sort.key === "status" ? effectiveStatus(a) : a.payerName;
    const right = sort.key === "amount" ? parseBRL(b.amount) : sort.key === "dueDate" ? parseDateBR(b.dueDate).getTime() : sort.key === "status" ? effectiveStatus(b) : b.payerName;
    const comparison = typeof left === "number" && typeof right === "number" ? left - right : String(left).localeCompare(String(right), "pt-BR", { numeric: true, sensitivity: "base" });
    return sort.direction === "asc" ? comparison : -comparison;
  }), quick, (item) => parseDateBR(item.dueDate).getTime(), (item) => parseBRL(item.amount)), [accounts, category, dateFrom, dateTo, quick, search, sort, status, store]);
  const visible = showAll ? filtered : filtered.slice(0, DEFAULT_LIST_LIMIT);
  const totals = useMemo(() => filtered.reduce((result, item) => {
    const currentStatus = effectiveStatus(item);
    const amount = parseBRL(item.amount);
    const received = parseBRL(item.receivedAmount || "R$ 0,00");
    result.count += 1;
    result.total += amount;
    result.received += received;
    if (currentStatus === "Atrasado") result.overdue += Math.max(amount - received, 0);
    if (currentStatus === "Recebido parcialmente") result.partial += Math.max(amount - received, 0);
    return result;
  }, { count: 0, overdue: 0, partial: 0, received: 0, total: 0 }), [filtered]);
  const alerts = useMemo(() => accounts.filter((item) => {
    const currentStatus = effectiveStatus(item);
    if (currentStatus === "Recebido" || currentStatus === "Cancelado") return false;
    const daysUntilDue = Math.ceil((parseDateBR(item.dueDate).getTime() - todaySaoPaulo().getTime()) / 86_400_000);
    return daysUntilDue <= 7;
  }).toSorted((a, b) => parseDateBR(a.dueDate).getTime() - parseDateBR(b.dueDate).getTime()), [accounts]);
  const visibleAlerts = showAllAlerts ? alerts : alerts.slice(0, 5);

  function requestSort(key: typeof sort.key) { setQuick(null); setSort((current) => ({ direction: current.key === key && current.direction === "asc" ? "desc" : "asc", key })); }
  function startEdit(account: AccountReceivable) {
    setEditing(account);
    setForm({ amount: account.amount, categoryName: account.categoryName || "", description: account.description, dueDate: toDateInput(account.dueDate), installmentDueDates: [toDateInput(account.dueDate)], installments: "1", invoiceNumber: account.invoiceNumber || "", issueDate: toDateInput(account.issueDate || ""), notes: account.notes || "", payerDocument: account.payerDocument || "", payerEmail: account.payerEmail || "", payerName: account.payerName, payerPhone: account.payerPhone || "", paymentMethod: account.paymentMethod || "", recurring: account.recurring === true, store: account.store });
    setShowForm(true);
  }
  async function submit() {
    setLocalError("");
    if (!form.payerName.trim() || !form.description.trim() || parseBRL(form.amount) <= 0 || !form.dueDate) { setLocalError("Informe pagador, descrição, valor e vencimento."); return; }
    setSaving(true);
    const normalized = { ...form, description: toTitleCaseBR(form.description), payerName: toTitleCaseBR(form.payerName) };
    try { if (editing && onUpdate) await onUpdate(editing, normalized); else await onCreate(normalized); setForm(emptyForm()); setEditing(null); setShowForm(false); } catch (submitError) { setLocalError(submitError instanceof Error ? submitError.message : "Não foi possível salvar o recebimento."); } finally { setSaving(false); }
  }
  async function createCategory() {
    const name = toTitleCaseBR(newCategoryName.trim());
    if (!name || !onCreateCategory) return;
    const created = await onCreateCategory(name);
    if (created) {
      updateForm({ categoryName: created.name });
      setNewCategoryName("");
    }
  }
  function updateInstallments(value: string) {
    const count = Math.min(Math.max(Number(value) || 1, 1), 60);
    setForm((current) => ({ ...current, installments: String(count), installmentDueDates: Array.from({ length: count }, (_, index) => current.installmentDueDates[index] || nextMonthDate(current.dueDate, index)) }));
  }
  function exportCsv() {
    const rows = [["Orquestra Hub - Contas a receber"], ["Pagador", "Descrição", "Categoria", "Loja", "Vencimento", "Valor", "Recebido", "Saldo", "Status"], ...filtered.map((item) => [item.payerName, item.description, item.categoryName || "Sem categoria", item.store, item.dueDate, item.amount, item.receivedAmount || "R$ 0,00", item.remainingAmount || item.amount, effectiveStatus(item)])];
    const url = URL.createObjectURL(new Blob([`\uFEFF${rows.map((row) => row.map(csvCell).join(";")).join("\r\n")}`], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a"); link.download = `contas-a-receber-${new Date().toISOString().slice(0, 10)}.csv`; link.href = url; link.click(); URL.revokeObjectURL(url);
  }

  return <div className="space-y-5">
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
      {[["A receber", totals.total - totals.received, "text-cyan-800"], ["Recebido", totals.received, "text-emerald-700"], ["Parcial", totals.partial, "text-amber-800"], ["Atrasado", totals.overdue, "text-rose-700"], ["Lançamentos", totals.count, "text-slate-950"]].map(([label, value, tone]) => <article className="motion-card rounded-lg border border-slate-200 bg-white p-4 shadow-sm" key={String(label)}><p className="text-sm font-medium text-slate-500">{label}</p><strong className={`mt-2 block text-xl ${tone}`}><SensitiveValue value={label === "Lançamentos" ? String(value) : brCurrencyFormatter.format(Number(value))} /></strong><span className="mt-1 block text-xs text-slate-500">{label === "Lançamentos" ? "registro(s) filtrado(s)" : "no filtro atual"}</span></article>)}
    </div>
    {alerts.length ? <section className="rounded-lg border border-amber-200 bg-amber-50/70 p-4"><div className="flex items-start justify-between gap-3"><div className="flex items-start gap-2"><AlertTriangle className="mt-0.5 text-amber-700" size={18} /><div><h3 className="font-semibold text-slate-950">Alertas de recebimento</h3><p className="mt-1 text-sm text-slate-600">Contas vencidas ou com vencimento nos próximos 7 dias.</p></div></div><span className="rounded-full bg-amber-200 px-2.5 py-1 text-xs font-semibold text-amber-900">{alerts.length}</span></div><div className="mt-3 max-h-[280px] space-y-2 overflow-y-auto pr-1">{visibleAlerts.map((item) => { const daysUntilDue = Math.ceil((parseDateBR(item.dueDate).getTime() - todaySaoPaulo().getTime()) / 86_400_000); return <div className="flex flex-col gap-1 rounded-md border border-amber-200 bg-white px-3 py-2 text-sm sm:flex-row sm:items-center sm:justify-between" key={item.id}><span><strong>{item.payerName}</strong><span className="ml-2 text-slate-500">{item.description}</span></span><span className={daysUntilDue < 0 ? "font-semibold text-rose-700" : "font-semibold text-amber-800"}>{daysUntilDue < 0 ? `Atrasado há ${Math.abs(daysUntilDue)} dia(s)` : daysUntilDue === 0 ? "Vence hoje" : `Vence em ${daysUntilDue} dia(s)`} · {item.amount}</span></div>; })}</div><ListVisibilityToggle expanded={showAllAlerts} onToggle={() => setShowAllAlerts((current) => !current)} total={alerts.length} /></section> : null}
    {canWrite ? <div className="flex flex-wrap justify-end gap-2"><button className="inline-flex h-11 items-center gap-2 rounded-md bg-slate-950 px-4 text-sm font-semibold text-white hover:bg-slate-800" onClick={() => { setEditing(null); setForm(emptyForm()); setShowForm((current) => !current); }} type="button">{showForm ? <X size={17} /> : <Plus size={17} />}{showForm ? "Cancelar lançamento" : "Nova conta a receber"}</button><button className="inline-flex h-11 items-center gap-2 rounded-md border border-emerald-700 px-4 text-sm font-semibold text-emerald-800 hover:bg-emerald-50" onClick={exportCsv} type="button"><Download size={17} />Exportar</button></div> : null}
    {showForm ? <CollapsiblePanel defaultOpen description={editing ? "Atualize os dados deste recebimento." : "Cadastre uma entrada sem criar estoque, pedido ou venda."} eyebrow="Lançamento" storageKey="accounts-receivable-form-open" title={editing ? "Editar conta a receber" : "Nova conta a receber"}>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Field label="Origem/Pagador" value={form.payerName} onChange={(value) => updateForm({ payerName: toTitleCaseTypingBR(value) })} />
        <Field label="CPF/CNPJ (opcional)" value={form.payerDocument} onChange={(value) => updateForm({ payerDocument: formatDocument(value) })} />
        <Field label="E-mail (opcional)" value={form.payerEmail} onChange={(value) => updateForm({ payerEmail: value })} type="email" />
        <Field label="Telefone (opcional)" value={form.payerPhone} onChange={(value) => updateForm({ payerPhone: formatPhone(value) })} />
        <Field label="Descrição" value={form.description} onChange={(value) => updateForm({ description: toTitleCaseTypingBR(value) })} />
        <Field label="Número do documento" value={form.invoiceNumber} onChange={(value) => updateForm({ invoiceNumber: value })} />
        <Field label="Valor total" value={form.amount} onChange={(value) => updateForm({ amount: formatBRL(value) })} />
        <Select label="Categoria" value={form.categoryName} options={["", ...categories]} onChange={(value) => updateForm({ categoryName: value })} />
        {onCreateCategory ? <div className="flex gap-2"><div className="min-w-0 flex-1"><Field label="Nova categoria" value={newCategoryName} onChange={(value) => setNewCategoryName(value)} />{categoryError ? <p className="mt-1 text-xs text-rose-600">{categoryError}</p> : null}</div><button className="mt-7 h-11 shrink-0 rounded-md border border-slate-300 px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50" onClick={createCategory} type="button">Criar</button></div> : null}
        <Select label="Loja/Unidade" value={form.store} options={["", ...storeOptions]} onChange={(value) => updateForm({ store: value })} />
        <Field label="Data do lançamento" value={form.issueDate} onChange={(value) => updateForm({ issueDate: value })} type="date" />
        <Field label="Primeiro vencimento" value={form.dueDate} onChange={(value) => setForm((current) => ({ ...current, dueDate: value, installmentDueDates: current.installmentDueDates.map((date, index) => index === 0 ? value : date || nextMonthDate(value, index)) }))} type="date" />
        <Select label="Forma prevista" value={form.paymentMethod} options={["", "PIX", "Boleto", "Transferência", "Dinheiro", "Cartão"]} onChange={(value) => updateForm({ paymentMethod: value })} />
        <Field label="Quantidade de parcelas" value={form.installments} onChange={updateInstallments} type="number" min="1" max="60" />
        <label className="flex items-center gap-2 pt-8 text-sm text-slate-700"><input checked={form.recurring} onChange={(event) => updateForm({ recurring: event.target.checked })} type="checkbox" />Recebimento recorrente</label>
        <div className="md:col-span-2 xl:col-span-4"><Field label="Observações" value={form.notes} onChange={(value) => updateForm({ notes: value })} /></div>
        {Number(form.installments) > 1 ? <div className="md:col-span-2 xl:col-span-4"><p className="text-sm font-semibold text-slate-700">Vencimentos individuais</p><div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{form.installmentDueDates.map((date, index) => <Field key={index} label={`Parcela ${index + 1}`} value={date} onChange={(value) => setForm((current) => ({ ...current, installmentDueDates: current.installmentDueDates.map((item, itemIndex) => itemIndex === index ? value : item) }))} type="date" />)}</div></div> : null}
      </div>
      {localError || error ? <p className="mt-4 rounded-md bg-rose-50 px-3 py-2 text-sm font-medium text-rose-800">{localError || error}</p> : null}
      <div className="mt-5 flex justify-end gap-2"><button className="inline-flex h-10 items-center gap-2 rounded-md border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50" onClick={() => { setShowForm(false); setEditing(null); }} type="button">Cancelar</button><button className="inline-flex h-10 items-center gap-2 rounded-md bg-slate-950 px-4 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60" disabled={saving} onClick={submit} type="button">{saving ? "Salvando..." : editing ? "Salvar alterações" : "Salvar recebimento"}</button></div>
    </CollapsiblePanel> : null}
    <div className="grid gap-3 rounded-lg border border-slate-200 bg-white p-4 shadow-sm md:grid-cols-2 xl:grid-cols-6"><Field label="Buscar pagador, descrição ou documento" value={search} onChange={setSearch} /><Select label="Status" value={status} options={["Todos", ...statusOptions]} onChange={(value) => setStatus(value as "Todos" | AccountReceivableStatus)} /><Select label="Categoria" value={category} options={["Todas", ...categories]} onChange={setCategory} /><Select label="Loja" value={store} options={["Todas", ...storeOptions]} onChange={setStore} /><Field label="Vencimento desde" type="date" value={dateFrom} onChange={setDateFrom} /><Field label="Vencimento até" type="date" value={dateTo} onChange={setDateTo} /><button className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-slate-300 px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 xl:col-span-6" onClick={() => { setSearch(""); setStatus("Todos"); setCategory("Todas"); setStore("Todas"); setDateFrom(""); setDateTo(""); }} type="button"><RotateCcw size={16} />Limpar filtros</button></div>
    <QuickSort onChange={setQuick} value={quick} />
    <div className={`divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white shadow-sm lg:hidden ${showAll ? "max-h-[560px] overflow-auto" : "overflow-hidden"}`}>{visible.length ? visible.map((item) => <article className="px-3 py-2.5" key={item.id}><div className="flex items-start justify-between gap-3"><div className="min-w-0"><h4 className="truncate text-sm font-semibold text-slate-950">{item.payerName}</h4><p className="mt-0.5 truncate text-xs text-slate-500">{item.dueDate} · {item.installment} · {item.invoiceNumber || "Sem documento"}{item.store ? ` · ${item.store}` : ""}</p>{item.description ? <p className="mt-0.5 truncate text-[11px] text-slate-500">{item.description}</p> : null}</div><div className="shrink-0 text-right"><span className="block text-sm font-semibold text-slate-950"><SensitiveValue value={item.amount} /></span><span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${statusStyles[effectiveStatus(item)]}`}>{effectiveStatus(item)}</span></div></div><div className="mt-2 flex flex-wrap items-center gap-1.5">{canWrite ? <button aria-label="Editar recebimento" className="rounded-md border border-slate-200 p-1.5 text-slate-700 hover:bg-amber-50" onClick={() => startEdit(item)} title="Editar recebimento" type="button"><Pencil size={15} /></button> : null}{onMarkReceived && effectiveStatus(item) !== "Recebido" ? <button aria-label="Confirmar recebimento" className="rounded-md border border-slate-200 p-1.5 text-emerald-700 hover:bg-emerald-50" onClick={() => onMarkReceived(item)} title="Confirmar recebimento" type="button"><CheckCircle2 size={15} /></button> : null}{onReceiptSelected ? <label aria-label="Anexar comprovante" className="cursor-pointer rounded-md border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-50" title="Anexar comprovante do recebimento"><input className="sr-only" accept="application/pdf,image/jpeg,image/png,image/webp" onChange={(event) => { const file = event.target.files?.[0]; if (file) onReceiptSelected(item, file); event.target.value = ""; }} type="file" /><Paperclip aria-hidden="true" size={15} /></label> : null}{onDelete ? <button aria-label="Remover recebimento" className="rounded-md border border-slate-200 p-1.5 text-rose-600 hover:bg-rose-50" onClick={() => onDelete(item)} title="Remover recebimento" type="button"><Trash2 size={15} /></button> : null}{effectiveStatus(item) === "Recebido parcialmente" && item.receivedAmount ? <span className="ml-auto text-[11px] text-slate-500">Recebido <SensitiveValue value={item.receivedAmount} /></span> : null}</div></article>) : <p className="px-4 py-10 text-center text-sm text-slate-500">Nenhum recebimento encontrado.</p>}</div>
    <div className={showAll ? "hidden max-h-[560px] overflow-auto rounded-lg border border-slate-200 bg-white shadow-sm lg:block" : "hidden overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-sm lg:block"}><table className="w-full min-w-[1200px] text-left text-sm"><thead className="bg-slate-50 text-slate-600"><tr><SortableHeader active={sort.key === "payerName"} direction={sort.direction} label="Origem/Pagador" onClick={() => requestSort("payerName")} className="px-4 py-3" /><SortableHeader active={sort.key === "dueDate"} direction={sort.direction} label="Vencimento" onClick={() => requestSort("dueDate")} className="px-4 py-3" /><th className="px-4 py-3">Descrição</th><th className="px-4 py-3">Categoria</th><th className="px-4 py-3">Loja</th><SortableHeader active={sort.key === "amount"} direction={sort.direction} label="Valor" onClick={() => requestSort("amount")} className="px-4 py-3" /><th className="px-4 py-3">Recebido</th><SortableHeader active={sort.key === "status"} direction={sort.direction} label="Status" onClick={() => requestSort("status")} className="px-4 py-3" /><th className="px-4 py-3 text-center">Ações</th></tr></thead><tbody className="divide-y divide-slate-100">{visible.length ? visible.map((item) => <tr key={item.id}><td className="px-4 py-3"><strong>{item.payerName}</strong><span className="mt-1 block text-xs text-slate-500">{item.invoiceNumber || "Sem documento"} · {item.installment}</span></td><td className="px-4 py-3">{item.dueDate}</td><td className="max-w-[220px] break-words px-4 py-3">{item.description}</td><td className="px-4 py-3">{item.categoryName || "Sem categoria"}</td><td className="px-4 py-3">{item.store || "Sem loja"}</td><td className="px-4 py-3 font-semibold"><SensitiveValue value={item.amount} /></td><td className="px-4 py-3"><SensitiveValue value={item.receivedAmount || "R$ 0,00"} /></td><td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusStyles[effectiveStatus(item)]}`}>{effectiveStatus(item)}</span></td><td className="px-4 py-3"><div className="flex justify-center gap-1">{canWrite ? <button aria-label="Editar recebimento" className="rounded-md border border-slate-200 p-2 text-slate-700 hover:bg-amber-50" onClick={() => startEdit(item)} title="Editar recebimento" type="button"><Pencil size={16} /></button> : null}{onMarkReceived && effectiveStatus(item) !== "Recebido" ? <button aria-label="Confirmar recebimento" className="rounded-md border border-slate-200 p-2 text-emerald-700 hover:bg-emerald-50" onClick={() => onMarkReceived(item)} title="Confirmar recebimento" type="button"><CheckCircle2 size={16} /></button> : null}{onReceiptSelected ? <label aria-label="Anexar comprovante" className="cursor-pointer rounded-md border border-slate-200 p-2 text-slate-700 hover:bg-slate-50" title="Anexar comprovante do recebimento"><input className="sr-only" accept="application/pdf,image/jpeg,image/png,image/webp" onChange={(event) => { const file = event.target.files?.[0]; if (file) onReceiptSelected(item, file); event.target.value = ""; }} type="file" /><Paperclip aria-hidden="true" size={16} /></label> : null}{onDelete ? <button aria-label="Remover recebimento" className="rounded-md border border-slate-200 p-2 text-rose-600 hover:bg-rose-50" onClick={() => onDelete(item)} title="Remover recebimento" type="button"><Trash2 size={16} /></button> : null}</div></td></tr>) : <tr><td className="px-4 py-10 text-center text-slate-500" colSpan={9}>Nenhum recebimento encontrado.</td></tr>}</tbody></table></div>
    <ListVisibilityToggle expanded={showAll} onToggle={() => setShowAll((current) => !current)} total={filtered.length} />
  </div>;
}

function toDateInput(value: string) {
  if (!value) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const [day, month, year] = value.split("/");
  return year ? `${year}-${month}-${day}` : value;
}

function Field({ label, value, onChange, type = "text", min, max }: { label: string; value: string; onChange: (value: string) => void; type?: string; min?: string; max?: string }) {
  return <label className="block"><span className="text-sm font-medium text-slate-700">{label}</span><input className="mt-2 h-11 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-cyan-600 focus:ring-2 focus:ring-cyan-100" min={min} max={max} onChange={(event) => onChange(event.target.value)} type={type} value={value} /></label>;
}

function Select({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (value: string) => void }) {
  return <label className="block"><span className="text-sm font-medium text-slate-700">{label}</span><select className="mt-2 h-11 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-cyan-600 focus:ring-2 focus:ring-cyan-100" onChange={(event) => onChange(event.target.value)} value={value}>{options.map((option) => <option key={option} value={option}>{option || "Não informado"}</option>)}</select></label>;
}
