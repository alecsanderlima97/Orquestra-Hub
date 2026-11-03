"use client";

import { CheckCircle2, X } from "lucide-react";
import { formatBRL } from "@/lib/formatters/br";
import type { AccountReceivable } from "../types/accountReceivableTypes";

export type AccountReceivableReceiveForm = {
  amount: string;
  destinationAccount: string;
  paymentMethod: string;
  receivedDate: string;
};

export function AccountReceivableReceiveModal({ account, error, form, onCancel, onChange, onConfirm, saving }: { account: AccountReceivable | null; error?: string; form: AccountReceivableReceiveForm; onCancel: () => void; onChange: (changes: Partial<AccountReceivableReceiveForm>) => void; onConfirm: () => Promise<void>; saving?: boolean }) {
  if (!account) return null;

  return (
    <div aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 px-4 py-6" role="dialog">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-lg border border-slate-200 bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-cyan-700">Contas a receber</p>
            <h2 className="mt-1 text-xl font-semibold text-slate-950">Registrar recebimento</h2>
            <p className="mt-1 text-sm text-slate-500">Informe os dados da baixa para manter o histórico financeiro completo.</p>
          </div>
          <button aria-label="Fechar registro de recebimento" className="rounded-md border border-slate-200 p-2 text-slate-600 hover:bg-slate-50" disabled={saving} onClick={onCancel} title="Fechar" type="button"><X size={18} /></button>
        </div>
        <div className="mt-5 rounded-md border border-cyan-100 bg-cyan-50/60 p-4 text-sm text-slate-700">
          <p><strong className="text-slate-950">Pagador:</strong> {account.payerName}</p>
          <p className="mt-1"><strong className="text-slate-950">Descrição:</strong> {account.description}</p>
          <p className="mt-1"><strong className="text-slate-950">Valor original:</strong> {account.amount}</p>
          <p className="mt-1"><strong className="text-slate-950">Saldo restante:</strong> {account.remainingAmount || account.amount}</p>
          <p className="mt-1"><strong className="text-slate-950">Vencimento:</strong> {account.dueDate}</p>
        </div>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <Field label="Valor recebido" value={form.amount} onChange={(value) => onChange({ amount: formatBRL(value) })} />
          <Field label="Data do recebimento" type="date" value={form.receivedDate} onChange={(value) => onChange({ receivedDate: value })} />
          <Select label="Forma recebida" value={form.paymentMethod} options={["", "PIX", "Boleto", "Transferência", "Dinheiro", "Cartão", "Outro"]} onChange={(value) => onChange({ paymentMethod: value })} />
          <Field label="Conta destino (opcional)" placeholder="Ex.: Banco principal" value={form.destinationAccount} onChange={(value) => onChange({ destinationAccount: value })} />
        </div>
        <p className="mt-4 text-xs text-slate-500">O comprovante continua opcional e pode ser anexado na ação de clipe após o registro.</p>
        {error ? <p className="mt-4 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-medium text-rose-800" role="alert">{error}</p> : null}
        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60" disabled={saving} onClick={onCancel} type="button">Cancelar</button>
          <button className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800 disabled:cursor-wait disabled:opacity-60" disabled={saving} onClick={() => void onConfirm()} type="button"><CheckCircle2 size={17} />{saving ? "Salvando..." : "Confirmar recebimento"}</button>
        </div>
      </div>
    </div>
  );
}

function Field({ label, placeholder, type = "text", value, onChange }: { label: string; placeholder?: string; type?: string; value: string; onChange: (value: string) => void }) {
  return <label className="block"><span className="text-sm font-medium text-slate-700">{label}</span><input className="mt-2 h-11 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-cyan-600 focus:ring-2 focus:ring-cyan-100" onChange={(event) => onChange(event.target.value)} placeholder={placeholder} type={type} value={value} /></label>;
}

function Select({ label, options, value, onChange }: { label: string; options: string[]; value: string; onChange: (value: string) => void }) {
  return <label className="block"><span className="text-sm font-medium text-slate-700">{label}</span><select className="mt-2 h-11 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-cyan-600 focus:ring-2 focus:ring-cyan-100" onChange={(event) => onChange(event.target.value)} value={value}>{options.map((option) => <option key={option} value={option}>{option || "Não informado"}</option>)}</select></label>;
}
