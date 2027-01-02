export interface SupplierStatementRow {
  date: string;
  type: 'bill' | 'bill_payment';
  reference: string;
  debit: number;
  credit: number;
  balance: number;
  currency: string;
  billId?: number;
  paymentId?: number;
  paymentMethod?: string | null;
}

export interface SupplierStatement {
  supplier: {
    id: number;
    businessId: number;
    name: string;
    email?: string | null;
    contactPerson?: string | null;
  };
  rows: SupplierStatementRow[];
  balances: Record<string, number>;
  hasOutstanding: boolean;
  generatedAt: string;
}
