import type { FixedExpense } from "@/features/fixed-expenses/types/fixedExpenseTypes";
import type { AccountPayable } from "../types/accountPayableTypes";

/**
 * Gera as contas PREVISTAS das despesas fixas ativas para os próximos meses.
 * São só visualização: não ficam salvas e somem quando a conta real do mês é gerada.
 */
export function projectFixedExpenseAccounts(expenses: FixedExpense[], existing: AccountPayable[], today: Date, months = 12): AccountPayable[] {
  // Evita duplicar: considera já lançada a conta da mesma despesa fixa pelo mês de referência OU pelo mês do vencimento.
  const existingKeys = new Set<string>();
  existing.filter((item) => item.fixedExpenseId).forEach((item) => {
    if (item.referenceMonth) existingKeys.add(`${item.fixedExpenseId}:${item.referenceMonth}`);
    const [, dueMonth, dueYear] = (item.dueDate || "").split("/");
    if (dueMonth && dueYear) existingKeys.add(`${item.fixedExpenseId}:${dueYear}-${dueMonth.padStart(2, "0")}`);
  });
  const projected: AccountPayable[] = [];
  for (let offset = 1; offset <= months; offset += 1) {
    const year = today.getFullYear() + Math.floor((today.getMonth() + offset) / 12);
    const month = (today.getMonth() + offset) % 12;
    const referenceMonth = `${year}-${String(month + 1).padStart(2, "0")}`;
    const lastDay = new Date(year, month + 1, 0).getDate();
    expenses.filter((expense) => expense.active !== false).forEach((expense) => {
      if (existingKeys.has(`${expense.id}:${referenceMonth}`)) return;
      const day = Math.min(Math.max(Number(expense.dueDay) || 1, 1), lastDay);
      projected.push({
        amount: expense.amount,
        categoryName: expense.category,
        dueDate: `${String(day).padStart(2, "0")}/${String(month + 1).padStart(2, "0")}/${year}`,
        fixedExpenseId: expense.id,
        id: `previsto-${expense.id}-${referenceMonth}`,
        installment: "Mensal",
        invoiceNumber: "",
        projected: true,
        referenceMonth,
        status: "Aberto",
        store: expense.store,
        supplier: expense.payee || expense.name,
      } as AccountPayable);
    });
  }
  return projected;
}
