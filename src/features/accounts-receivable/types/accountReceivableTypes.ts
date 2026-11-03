export type AccountReceivableStatus = "A receber" | "Recebido parcialmente" | "Recebido" | "Atrasado" | "Cancelado" | "Renegociado";

export type AccountReceivable = {
  id: string;
  tenantId?: string;
  payerName: string;
  payerDocument?: string;
  payerEmail?: string;
  payerPhone?: string;
  description: string;
  categoryName?: string;
  store: string;
  invoiceNumber?: string;
  amount: string;
  receivedAmount?: string;
  remainingAmount?: string;
  dueDate: string;
  issueDate?: string;
  receivedAt?: string;
  receivedDate?: string;
  receivedPaymentMethod?: string;
  destinationAccount?: string;
  paymentMethod?: string;
  installment: string;
  installmentNumber?: number;
  totalInstallments?: number;
  seriesId?: string;
  recurring?: boolean;
  interestAmount?: string;
  lateFeeAmount?: string;
  discountAmount?: string;
  receiptName?: string;
  receiptPath?: string;
  receiptUrl?: string;
  notes?: string;
  status: AccountReceivableStatus;
};

export type AccountReceivableForm = {
  payerName: string;
  payerDocument: string;
  payerEmail: string;
  payerPhone: string;
  description: string;
  categoryName: string;
  store: string;
  invoiceNumber: string;
  amount: string;
  issueDate: string;
  dueDate: string;
  paymentMethod: string;
  installments: string;
  installmentDueDates: string[];
  recurring: boolean;
  notes: string;
};

