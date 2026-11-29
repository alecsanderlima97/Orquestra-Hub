import { SensitiveValue } from "@/components/ui/PrivacyContext";

export type AccountsPayableSummaryItem = {
  label: string;
  value: string;
  helper: string;
};

export function AccountsPayableSummary({ items }: { items: AccountsPayableSummaryItem[] }) {
  return (
    <div className="mb-4 grid grid-cols-2 gap-2 sm:gap-4 md:grid-cols-4">
      {items.map((item) => (
        <article className="motion-card rounded-lg border border-slate-200 bg-white p-3 shadow-sm sm:p-4" key={item.label}>
          <p className="text-xs font-medium text-slate-500 sm:text-sm">{item.label}</p>
          <strong className="mt-1 block text-base text-slate-950 sm:mt-2 sm:text-xl"><SensitiveValue value={item.value} /></strong>
          <span className="mt-1 hidden text-xs text-slate-500 sm:block">{item.helper}</span>
        </article>
      ))}
    </div>
  );
}
