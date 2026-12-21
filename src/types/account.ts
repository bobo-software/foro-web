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
  openingBalance: number;
  balance: number;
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
  balance?: number;
  notes?: string | null;
  sortOrder?: number;
  isArchived?: boolean;
}

export type UpdateAccountInput = Partial<Omit<CreateAccountInput, 'businessId'>>;
