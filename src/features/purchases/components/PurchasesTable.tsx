import { applyQuickSort, QuickSort, type QuickSortValue } from "@/components/ui/QuickSort";
import { FileText, Paperclip, Pencil, Trash2, Upload } from "lucide-react";
import { useMemo, useState } from "react";
import { DEFAULT_LIST_LIMIT, ListVisibilityToggle } from "@/components/ui/ListVisibilityToggle";
import { SortableHeader, type SortDirection } from "@/components/ui/SortableHeader";
import { parseBRL, parseDateBR } from "@/lib/formatters/br";
import type { Purchase } from "../types/purchaseTypes";

type Props = {
  purchases: Purchase[];
  onEdit?: (purchase: Purchase) => void;
  onDelete?: (purchase: Purchase) => void;
  onDeleteInvoice?: (purchase: Purchase) => void;
  onDeleteBoleto?: (purchase: Purchase, index: number) => void;
  onReplaceInvoice?: (purchase: Purchase, file: File) => void;
  /** Compras salvas sem parcelas em Contas a pagar. */
  missingInstallmentIds?: Set<string>;
  onGenerateInstallments?: (purchase: Purchase, firstDueDate: string) => void;
};

function brToInput(value: string) {
  const [day, month, year] = value.split("/");
  return year ? `${year}-${month}-${day}` : "";
}

function MissingInstallments({ onGenerate, purchase }: { onGenerate?: (purchase: Purchase, firstDueDate: string) => void; purchase: Purchase }) {
  const [date, setDate] = useState(() => brToInput(purchase.issueDate));
  return <div className="mt-2 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-2 text-xs text-amber-900">
    <p className="font-semibold">Sem parcelas em Contas a pagar</p>
    {onGenerate ? <div className="mt-1.5 flex flex-wrap items-end gap-2"><label className="block"><span className="text-[11px]">1º vencimento</span><input className="mt-0.5 block h-8 rounded-md border border-amber-300 bg-white px-2 text-xs text-slate-900" onChange={(event) => setDate(event.target.value)} type="date" value={date} /></label><button className="h-8 rounded-md bg-slate-950 px-3 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50" disabled={!date} onClick={() => onGenerate(purchase, date)} type="button">Gerar {purchase.installments || 1} parcela(s)</button></div> : null}
  </div>;
}

type PurchaseSortKey = "description" | "installments" | "invoiceNumber" | "issueDate" | "store" | "supplier" | "total";

export function PurchasesTable({ missingInstallmentIds, onDelete, onDeleteBoleto, onDeleteInvoice, onEdit, onGenerateInstallments, onReplaceInvoice, purchases }: Props) {
  const canManage = Boolean(onEdit);
  const [sort, setSort] = useState<{ direction: SortDirection; key: PurchaseSortKey }>({ direction: "desc", key: "issueDate" });
  const [quick, setQuick] = useState<QuickSortValue | null>("near");
  const orderedPurchases = useMemo(() => quick ? applyQuickSort(purchases, quick, (item) => parseDateBR(item.issueDate).getTime(), (item) => parseBRL(item.total)) : purchases.toSorted((a, b) => {
    const left = sort.key === "total" ? parseBRL(a.total) : sort.key === "issueDate" ? parseDateBR(a.issueDate).getTime() : a[sort.key];
    const right = sort.key === "total" ? parseBRL(b.total) : sort.key === "issueDate" ? parseDateBR(b.issueDate).getTime() : b[sort.key];
    const comparison = typeof left === "number" && typeof right === "number" ? left - right : String(left).localeCompare(String(right), "pt-BR", { numeric: true, sensitivity: "base" });
    return sort.direction === "asc" ? comparison : -comparison;
  }), [purchases, quick, sort]);
  const [showAll, setShowAll] = useState(false);
  const visiblePurchases = showAll ? orderedPurchases : orderedPurchases.slice(0, DEFAULT_LIST_LIMIT);
  const requestSort = (key: PurchaseSortKey) => { setQuick(null); setSort((current) => ({ direction: current.key === key && current.direction === "asc" ? "desc" : "asc", key })); };

  return (
    <div className="mt-4 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-200 px-3 py-3 sm:px-5"><h3 className="text-base font-semibold text-slate-950">Notas lançadas</h3><QuickSort className="mt-2" onChange={setQuick} value={quick} /></div>
      <div className={`divide-y divide-slate-100 lg:hidden ${showAll && orderedPurchases.length > DEFAULT_LIST_LIMIT ? "max-h-[680px] overflow-y-auto" : ""}`}>
        {orderedPurchases.length ? visiblePurchases.map((purchase) => (
          <article className="px-3 py-2.5" key={purchase.id}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h4 className="truncate text-sm font-semibold text-slate-950">{purchase.supplier}</h4>
                <p className="mt-0.5 truncate text-xs text-slate-500">{purchase.issueDate} · {purchase.invoiceNumber || "Sem nota"} · {purchase.installments}x{purchase.store ? ` · ${purchase.store}` : ""}</p>
                {purchase.description ? <p className="mt-0.5 truncate text-[11px] text-slate-500">{purchase.description}</p> : null}
              </div>
              <span className="shrink-0 text-sm font-semibold text-slate-950">{purchase.total}</span>
            </div>
            {missingInstallmentIds?.has(purchase.id) ? <MissingInstallments onGenerate={onGenerateInstallments} purchase={purchase} /> : null}
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {purchase.invoiceAttachment ? <span className="inline-flex"><a aria-label="Abrir nota fiscal" className="rounded-l-md border border-slate-200 p-1.5 text-cyan-700 hover:bg-cyan-50" href={purchase.invoiceAttachment.url} rel="noreferrer" target="_blank" title={`Abrir ${purchase.invoiceAttachment.name}`}><FileText size={15} /></a>{onDeleteInvoice ? <button aria-label="Excluir nota fiscal" className="rounded-r-md border border-l-0 border-slate-200 p-1.5 text-rose-700 hover:bg-rose-50" onClick={() => onDeleteInvoice(purchase)} type="button"><Trash2 size={15} /></button> : null}</span> : null}
              {purchase.boletoAttachments?.map((file, index) => <span className="inline-flex" key={`${file.url}-${index}`}><a aria-label={`Abrir boleto ${file.installment || `${index + 1}`}`} className="rounded-l-md border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100" href={file.url} rel="noreferrer" target="_blank" title={`Abrir boleto ${file.installment || `${index + 1}`}`}><Paperclip size={15} /></a>{onDeleteBoleto ? <button aria-label={`Excluir boleto ${file.installment || `${index + 1}`}`} className="rounded-r-md border border-l-0 border-slate-200 p-1.5 text-rose-700 hover:bg-slate-100" onClick={() => onDeleteBoleto(purchase, index)} type="button"><Trash2 size={15} /></button> : null}</span>)}
              {canManage ? <><button aria-label="Editar nota" className="rounded-md border border-slate-200 p-1.5 text-slate-700 hover:bg-amber-50 hover:text-amber-800" onClick={() => onEdit?.(purchase)} title="Editar os dados desta nota" type="button"><Pencil size={15} /></button><label aria-label={purchase.invoiceAttachment ? "Substituir nota fiscal" : "Anexar nota fiscal"} className="cursor-pointer rounded-md border border-slate-200 p-1.5 text-cyan-700 hover:bg-cyan-50" title={purchase.invoiceAttachment ? "Substituir nota fiscal" : "Anexar nota fiscal"}><Upload size={15} /><input accept="application/pdf,image/*" className="sr-only" onChange={(event) => { const file = event.target.files?.[0]; if (file) onReplaceInvoice?.(purchase, file); event.target.value = ""; }} type="file" /></label>{onDelete ? <button aria-label="Excluir compra" className="rounded-md border border-slate-200 p-1.5 text-rose-600 hover:bg-rose-50" onClick={() => onDelete(purchase)} title="Excluir esta compra e as parcelas geradas" type="button"><Trash2 size={15} /></button> : null}</> : null}
            </div>
          </article>
        )) : <p className="px-2 py-8 text-center text-sm text-slate-500">Nenhuma nota lançada ainda.</p>}
      </div>

      <div className={`hidden overflow-auto lg:block ${showAll && orderedPurchases.length > DEFAULT_LIST_LIMIT ? "max-h-[680px]" : "max-h-[520px]"}`}>
      <table className="w-full min-w-[980px] text-left text-sm">
        <thead className="sticky top-0 z-10 bg-slate-50 text-slate-600"><tr><SortableHeader active={sort.key === "invoiceNumber"} direction={sort.direction} label="Nota" onClick={() => requestSort("invoiceNumber")} className="px-5 py-3" /><SortableHeader active={sort.key === "supplier"} direction={sort.direction} label="Fornecedor" onClick={() => requestSort("supplier")} className="px-5 py-3" /><SortableHeader active={sort.key === "description"} direction={sort.direction} label="Produtos" onClick={() => requestSort("description")} className="px-5 py-3" /><SortableHeader active={sort.key === "store"} direction={sort.direction} label="Loja" onClick={() => requestSort("store")} className="px-5 py-3" /><SortableHeader active={sort.key === "issueDate"} direction={sort.direction} label="Data" onClick={() => requestSort("issueDate")} className="px-5 py-3" /><SortableHeader active={sort.key === "total"} direction={sort.direction} label="Valor" onClick={() => requestSort("total")} className="px-5 py-3" /><SortableHeader active={sort.key === "installments"} direction={sort.direction} label="Parcelas" onClick={() => requestSort("installments")} className="px-5 py-3" /><th className="px-5 py-3 font-medium">Anexos</th>{canManage ? <th className="px-5 py-3 font-medium">Ações</th> : null}</tr></thead>
        <tbody className="divide-y divide-slate-100">
          {orderedPurchases.length ? visiblePurchases.map((purchase) => (
            <tr key={purchase.id}>
              <td className="px-5 py-4 font-medium">{purchase.invoiceNumber}</td><td className="px-5 py-4">{purchase.supplier}</td><td className="max-w-[260px] px-5 py-4 text-slate-700">{purchase.description || "Não informado"}</td><td className="px-5 py-4">{purchase.store}</td><td className="px-5 py-4">{purchase.issueDate}</td><td className="px-5 py-4 font-medium">{purchase.total}</td><td className="px-5 py-4">{purchase.installments}{missingInstallmentIds?.has(purchase.id) ? <MissingInstallments onGenerate={onGenerateInstallments} purchase={purchase} /> : null}</td>
              <td className="px-5 py-4"><div className="flex flex-wrap gap-2">
                {purchase.invoiceAttachment ? <span className="inline-flex"><a className="rounded-l-md border border-slate-200 p-2 text-cyan-700 hover:bg-cyan-50" href={purchase.invoiceAttachment.url} rel="noreferrer" target="_blank" title={`Abrir ${purchase.invoiceAttachment.name}`}><FileText size={16} /></a>{onDeleteInvoice ? <button className="rounded-r-md border border-l-0 border-slate-200 p-2 text-rose-700 hover:bg-rose-50" onClick={() => onDeleteInvoice(purchase)} title="Excluir nota fiscal" type="button"><Trash2 size={16} /></button> : null}</span> : null}
                {purchase.boletoAttachments?.map((file, index) => <span className="inline-flex" key={`${file.url}-${index}`}><a className="rounded-l-md border border-slate-200 p-2 text-slate-600 hover:bg-slate-100" href={file.url} rel="noreferrer" target="_blank" title={`Abrir boleto ${file.installment || `${index + 1}`}`}><Paperclip size={16} /></a>{onDeleteBoleto ? <button className="rounded-r-md border border-l-0 border-slate-200 p-2 text-rose-700 hover:bg-slate-100" onClick={() => onDeleteBoleto(purchase, index)} title={`Excluir boleto ${file.installment || `${index + 1}`}`} type="button"><Trash2 size={16} /></button> : null}</span>)}
              </div></td>
              {canManage ? <td className="px-5 py-4"><div className="flex gap-2"><button className="rounded-md border border-slate-200 p-2 hover:bg-amber-50 hover:text-amber-800" onClick={() => onEdit?.(purchase)} title="Editar os dados desta nota" type="button"><Pencil size={17} /></button><label className="cursor-pointer rounded-md border border-slate-200 p-2 text-cyan-700 hover:bg-cyan-50" title={purchase.invoiceAttachment ? "Substituir nota fiscal" : "Anexar nota fiscal"}><Upload size={17} /><input accept="application/pdf,image/*" className="sr-only" onChange={(event) => { const file = event.target.files?.[0]; if (file) onReplaceInvoice?.(purchase, file); event.target.value = ""; }} type="file" /></label>{onDelete ? <button aria-label="Excluir compra" className="rounded-md border border-slate-200 p-2 text-rose-600 hover:bg-rose-50" onClick={() => onDelete(purchase)} title="Excluir esta compra e as parcelas geradas" type="button"><Trash2 size={17} /></button> : null}</div></td> : null}
            </tr>
          )) : <tr><td className="px-5 py-8 text-center text-slate-500" colSpan={canManage ? 9 : 8}>Nenhuma nota lançada ainda.</td></tr>}
        </tbody>
      </table>
      </div>
      <div className="px-3 pb-3 sm:px-5">
        <ListVisibilityToggle expanded={showAll} onToggle={() => setShowAll((current) => !current)} total={orderedPurchases.length} />
      </div>
    </div>
  );
}
