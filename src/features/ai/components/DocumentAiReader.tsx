"use client";

import { Sparkles } from "lucide-react";

const accept = "application/pdf,image/jpeg,image/png,image/webp";

/** Caixa "Ler documento com IA": a pessoa escolhe um PDF/foto e a IA preenche o formulário. */
export function DocumentAiReader({ busy, description, message, onFile, title }: { busy: boolean; description: string; message?: string; onFile: (file: File) => void; title: string }) {
  return (
    <div className="rounded-md border border-cyan-200 bg-cyan-50/60 p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="flex items-center gap-2 text-sm font-semibold text-slate-900"><Sparkles className="text-cyan-700" size={17} />{title}</span>
          <span className="mt-1 block text-xs text-slate-600">{description} Usa 3 créditos de IA (não cobra se a leitura falhar). O arquivo não fica salvo.</span>
        </div>
        <label className={`inline-flex h-10 shrink-0 cursor-pointer items-center justify-center rounded-md bg-slate-950 px-4 text-sm font-semibold text-white hover:bg-slate-800 ${busy ? "pointer-events-none opacity-60" : ""}`}>
          {busy ? "Lendo..." : "Escolher PDF ou foto"}
          <input
            accept={accept}
            className="sr-only"
            disabled={busy}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) onFile(file);
            }}
            type="file"
          />
        </label>
      </div>
      {message ? <p aria-live="polite" className="mt-2 text-xs font-medium text-cyan-900">{message}</p> : null}
    </div>
  );
}
