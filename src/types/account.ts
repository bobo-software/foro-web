export const ACCOUNT_TYPES = [
  'loan',
  'credit_card',
  'supplier_account',
  'store_account',
  'other',
] as const;
export type AccountType = (typeof ACCOUNT_TYPES)[number];

export const ACCOUNT_TYPE_OPTIONS: { value: AccountType; label: string }[] = [
  { value: 'loan', label: 'Loan' },
  { value: 'credit_card', label: 'Credit card' },
  { value: 'supplier_account', label: 'Supplier account' },
  { value: 'store_account', label: 'Store account' },
  { value: 'other', label: 'Other' },
];

export interface Account {
  id: number;
  businessId: number;
  name: string;
  type: AccountType | string;
  currency: string;
  supplierId: number | null;
  openingBalance: number;
  balance: number;
  creditLimit: number | null;
  monthlyPayment: number | null;
  paymentDay: number | null;
  notes: string | null;
  sortOrder: number;
  isArchived: boolean;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface AccountTransaction {
  id: number;
  businessId: number;
  accountId: number;
  expenseId: number | null;
  kind: 'payment' | 'adjustment' | string;
  amount: number;
  date: string;
  reference: string | null;
  notes: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  expensePayee?: string | null;
  expenseReference?: string | null;
  expenseCategory?: string | null;
}

export interface CreateAccountInput {
  businessId: number;
  name: string;
  type?: AccountType;
  currency?: string;
  supplierId?: number | null;
  balance?: number;
  creditLimit?: number | null;
  monthlyPayment?: number | null;
  paymentDay?: number | null;
  notes?: string | null;
  sortOrder?: number;
  isArchived?: boolean;
}

export type UpdateAccountInput = Partial<Omit<CreateAccountInput, 'businessId'>>;

export type AccountPayStatus =
  | 'overdue'
  | 'due_today'
  | 'due_this_month'
  | 'unscheduled'
  | 'paid'
  | 'no_balance';

export interface AccountPayPlan {
  id: number;
  name: string;
  supplierId: number | null;
  balance: number;
  currency: string;
  monthlyPayment: number | null;
  paymentDay: number | null;
  dueDate: string | null;
  suggestedPayment: number;
  paidThisMonth: number;
  remainingThisMonth: number;
  status: AccountPayStatus;
}

export interface AccountPayPlanResponse {
  month: string;
  asOf: string;
  accounts: AccountPayPlan[];
}
