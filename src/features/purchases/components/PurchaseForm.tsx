import { FileText, Paperclip } from "lucide-react";
import { useState } from "react";
import { FormAlert } from "@/components/ui/FormAlert";
import { SelectField } from "@/components/ui/SelectField";
import { TextField } from "@/components/ui/TextField";
import { DocumentAiReader } from "@/features/ai/components/DocumentAiReader";
import { formatBRL, parseBRL, toTitleCaseBR } from "@/lib/formatters/br";

export type PurchaseFormState = { categoryId: string; dailyInterestAmount: string; dailyInterestPercent: string; description: string; dueDate: string; installmentDueDates: string[]; installments: string; invoiceNumber: string; issueDate: string; lateFeeAmount: string; lateFeePercent: string; protestAfterDays: string; store: string; supplier: string; total: string };
const accept = "application/pdf,image/jpeg,image/png,image/webp";

function addMonthsInput(date: string, months: number) {
  if (!date) return "";
  const [year, month, day] = date.split("-").map(Number);
  const next = new Date(year, month - 1 + months, day);
  return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}-${String(next.getDate()).padStart(2, "0")}`;
}

/** Valor de cada parcela × quantidade, em centavos para não perder arredondamento. */
function totalFromInstallment(installment: string, count: number) {
  return formatBRL((Math.round(parseBRL(installment) * 100) * count) / 100);
}

/** Mesma divisão usada ao salvar: centavos que sobram vão nas primeiras parcelas. */
function splitInstallments(total: string, count: number) {
  const cents = Math.round(parseBRL(total) * 100);
  const base = Math.floor(cents / count);
  return Array.from({ length: count }, (_, index) => (base + (index < cents % count ? 1 : 0)) / 100);
}

function buildDueDates(firstDueDate: string, installments: string) {
  const count = Math.max(Number(installments) || 1, 1);
  return Array.from({ length: count }, (_, index) => addMonthsInput(firstDueDate, index));
}

export function PurchaseForm({ aiBusy = false, aiMessage, onAiFile, boletoFiles, categoryError, categoryOptions, error, form, invoiceFile, newCategoryName, onBoletoFilesChange, onCategoryCreate, onChange, onInvoiceFileChange, onNewCategoryNameChange, onSubmit, storeOptions, supplierOptions }: { aiBusy?: boolean; aiMessage?: string; onAiFile?: (file: File) => void; boletoFiles: Array<File | null>; categoryError?: string; categoryOptions: { id: string; name: string }[]; error?: string; form: PurchaseFormState; invoiceFile: File | null; newCategoryName: string; onBoletoFilesChange: (files: Array<File | null>) => void; onCategoryCreate: () => void; onChange: (form: PurchaseFormState) => void; onInvoiceFileChange: (file: File | null) => void; onNewCategoryNameChange: (value: string) => void; onSubmit: () => void; storeOptions: string[]; supplierOptions: string[] }) {
  const installmentCount = Math.max(Number(form.installments) || 1, 1);
  const dueDates = Array.from({ length: installmentCount }, (_, index) => form.installmentDueDates[index] || addMonthsInput(form.dueDate, index));
  // Quando a pessoa digita o valor da parcela, ele fica fixo e o total = parcela × parcelas.
  const [typedInstallment, setInstallmentAmount] = useState<string | null>(null);
  // Se o total mudou por fora (IA, limpar formulário), volta a derivar a parcela do total.
  const installmentAmount = typedInstallment !== null && totalFromInstallment(typedInstallment, installmentCount) === formatBRL(form.total) ? typedInstallment : null;
  const shownInstallment = installmentAmount ?? formatBRL(parseBRL(form.total) / installmentCount);
  const installmentValues = splitInstallments(form.total, installmentCount);

  return <form className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
    {onAiFile ? <div className="mb-5"><DocumentAiReader busy={aiBusy} description="Envie a nota fiscal ou o boleto em PDF/foto e a IA preenche número, valor, datas, parcelas e regras de atraso." message={aiMessage} onFile={onAiFile} title="Preencher compra com IA" /></div> : null}
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      <SelectField label="Fornecedor" onChange={(supplier) => onChange({ ...form, supplier })} options={supplierOptions} value={form.supplier} />
      <SelectField label="Loja" onChange={(store) => onChange({ ...form, store })} options={storeOptions} value={form.store} />
      <label className="block">
        <span className="text-sm font-medium text-slate-700">Categoria</span>
        <select className="mt-2 h-11 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-950 outline-none transition focus:border-slate-950 focus:ring-2 focus:ring-slate-200" onChange={(event) => onChange({ ...form, categoryId: event.target.value })} value={form.categoryId}>
          <option value="">Sem categoria</option>
          {categoryOptions.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
        </select>
      </label>
      <div className="flex gap-2">
        <div className="min-w-0 flex-1">
          <TextField label="Nova categoria" onBlur={() => onNewCategoryNameChange(toTitleCaseBR(newCategoryName))} onChange={(event) => onNewCategoryNameChange(event.target.value)} placeholder="Ex.: Impostos" value={newCategoryName} />
          {categoryError ? <p className="mt-1 text-xs text-rose-600">{categoryError}</p> : null}
        </div>
        <button className="mt-7 h-11 shrink-0 rounded-md border border-slate-300 px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50" onClick={onCategoryCreate} type="button">Criar</button>
      </div>
      <TextField label="Número da nota" onChange={(event) => onChange({ ...form, invoiceNumber: event.target.value.toLocaleUpperCase("pt-BR") })} placeholder="NF 0000" value={form.invoiceNumber} />
      <TextField label="Descrição dos produtos" onBlur={() => onChange({ ...form, description: toTitleCaseBR(form.description) })} onChange={(event) => onChange({ ...form, description: event.target.value })} placeholder="Ex.: Vestidos, calças e acessórios" value={form.description} />
      <TextField label="Valor da parcela" onChange={(event) => { const value = formatBRL(event.target.value); setInstallmentAmount(value); onChange({ ...form, total: totalFromInstallment(value, installmentCount) }); }} placeholder="R$ 0,00" value={shownInstallment} />
      <TextField label="Valor total" onBlur={() => onChange({ ...form, total: formatBRL(form.total) })} onChange={(event) => { setInstallmentAmount(null); onChange({ ...form, total: formatBRL(event.target.value) }); }} placeholder="R$ 0,00" value={form.total} />
      <TextField label="Data da compra" onChange={(event) => onChange({ ...form, issueDate: event.target.value })} placeholder="dd/mm/aaaa" type="date" value={form.issueDate} />
      <TextField label="Parcelas" onChange={(event) => { const count = Math.max(Number(event.target.value) || 1, 1); onChange({ ...form, installmentDueDates: buildDueDates(form.dueDate, event.target.value), installments: event.target.value, ...(installmentAmount !== null ? { total: totalFromInstallment(installmentAmount, count) } : {}) }); }} placeholder="1" type="number" value={form.installments} />
      <TextField label="Primeiro vencimento" onChange={(event) => onChange({ ...form, dueDate: event.target.value, installmentDueDates: buildDueDates(event.target.value, form.installments) })} placeholder="dd/mm/aaaa" type="date" value={form.dueDate} />
    </div>
    {parseBRL(form.total) > 0 ? <p className="mt-4 rounded-md border border-cyan-200 bg-cyan-50 px-3 py-2 text-sm text-slate-800" aria-live="polite">
      <strong>{installmentCount}x</strong> de <strong>{formatBRL(installmentValues[0])}</strong>{installmentValues.some((value) => value !== installmentValues[0]) ? <> (algumas de {formatBRL(installmentValues[installmentCount - 1])})</> : null} · Total <strong>{formatBRL(form.total)}</strong>
    </p> : null}
    {installmentCount > 1 ? <div className="mt-5 rounded-lg border border-amber-200 bg-amber-50 p-4">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h3 className="text-sm font-semibold text-slate-950">Vencimentos por parcela</h3>
          <p className="mt-1 text-xs text-slate-600">O sistema preenche no padrão mensal. Ajuste aqui quando cada boleto tiver uma data diferente.</p>
        </div>
        <button className="mt-2 h-9 rounded-md border border-amber-300 bg-white px-3 text-xs font-semibold text-amber-900 hover:bg-amber-100 sm:mt-0" onClick={() => onChange({ ...form, installmentDueDates: buildDueDates(form.dueDate, form.installments) })} type="button">Voltar para padrão mensal</button>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {dueDates.map((dueDate, index) => (
          <TextField
            key={index}
            label={`Parcela ${index + 1}/${installmentCount} · ${formatBRL(installmentValues[index])}`}
            onChange={(event) => {
              const nextDueDates = [...dueDates];
              nextDueDates[index] = event.target.value;
              onChange({ ...form, installmentDueDates: nextDueDates });
            }}
            placeholder="dd/mm/aaaa"
            type="date"
            value={dueDate}
          />
        ))}
      </div>
    </div> : null}
    <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-4">
      <h3 className="text-sm font-semibold text-slate-950">Regras do boleto em atraso</h3>
      <p className="mt-1 text-xs text-slate-500">Preencha conforme o texto do boleto. Pode usar valor em reais, porcentagem ou ambos.</p>
      <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        <TextField label="Mora diaria (R$)" onBlur={() => onChange({ ...form, dailyInterestAmount: formatBRL(form.dailyInterestAmount) })} onChange={(event) => onChange({ ...form, dailyInterestAmount: formatBRL(event.target.value) })} placeholder="R$ 0,00" value={form.dailyInterestAmount} />
        <TextField label="Mora diaria (%)" onChange={(event) => onChange({ ...form, dailyInterestPercent: event.target.value.replace(/[^0-9,.]/g, "") })} placeholder="0,33" value={form.dailyInterestPercent} />
        <TextField label="Multa (R$)" onBlur={() => onChange({ ...form, lateFeeAmount: formatBRL(form.lateFeeAmount) })} onChange={(event) => onChange({ ...form, lateFeeAmount: formatBRL(event.target.value) })} placeholder="R$ 0,00" value={form.lateFeeAmount} />
        <TextField label="Multa (%)" onChange={(event) => onChange({ ...form, lateFeePercent: event.target.value.replace(/[^0-9,.]/g, "") })} placeholder="2,00" value={form.lateFeePercent} />
        <TextField label="Protesto apos dias" onChange={(event) => onChange({ ...form, protestAfterDays: event.target.value.replace(/\D/g, "") })} placeholder="Ex.: 5" type="number" value={form.protestAfterDays} />
      </div>
    </div>
    <div className="mt-5 grid gap-4 md:grid-cols-2">
      <label className="rounded-md border border-dashed border-slate-300 p-4 text-sm text-slate-700"><span className="flex items-center gap-2 font-semibold"><FileText size={18} />Nota fiscal</span><span className="mt-1 block text-xs text-slate-500">PDF ou imagem, até 10 MB.</span><input accept={accept} className="mt-3 block w-full text-xs" onChange={(event) => onInvoiceFileChange(event.target.files?.[0] || null)} type="file" />{invoiceFile ? <strong className="mt-2 block text-xs text-cyan-700">{invoiceFile.name}</strong> : null}</label>
      <div className="rounded-md border border-dashed border-slate-300 p-4 text-sm text-slate-700">
        <span className="flex items-center gap-2 font-semibold"><Paperclip size={18} />Boletos por parcela</span>
        <span className="mt-1 block text-xs text-slate-500">Vincule cada boleto à parcela correspondente. O anexo é opcional.</span>
        <div className="mt-3 grid gap-2">
          {Array.from({ length: installmentCount }, (_, index) => (
            <label className="flex flex-col gap-1 rounded-md border border-slate-200 bg-slate-50 p-2 text-xs" key={index}>
              <span className="font-semibold">Boleto da parcela {index + 1}/{installmentCount}</span>
              <input accept={accept} className="block w-full text-xs" onChange={(event) => { const nextFiles = [...boletoFiles]; nextFiles[index] = event.target.files?.[0] || null; onBoletoFilesChange(nextFiles); }} type="file" />
              {boletoFiles[index] ? <strong className="truncate text-cyan-700">{boletoFiles[index]?.name}</strong> : null}
            </label>
          ))}
        </div>
      </div>
    </div>
    <div className="mt-5 flex items-center justify-between gap-4"><FormAlert message={error} /><button className="h-11 rounded-md bg-slate-950 px-5 text-sm font-semibold text-white hover:bg-slate-800" onClick={onSubmit} title="Lançar a nota, anexos e criar automaticamente as parcelas." type="button">Gerar parcelas</button></div>
  </form>;
}
