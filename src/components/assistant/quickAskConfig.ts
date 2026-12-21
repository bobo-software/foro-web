import type { AssistantQuickSurface } from '../../types/assistant';

export interface QuickAskCopy {
  title: string;
  topic: string;
  summaryLabel: string;
  placeholder: string;
  suggestions: string[];
}

export const QUICK_ASK_COPY: Record<AssistantQuickSurface, QuickAskCopy> = {
  dashboard: {
    title: 'Ask Matthew AI about your dashboard',
    topic: 'your business',
    summaryLabel: 'Get Matthew AI summary',
    placeholder: 'Ask a question, e.g. “Who owes me the most?” or “What did I spend on fuel this month?”',
    suggestions: ['Who owes me the most?', 'Which invoices are overdue?', 'What did I spend this month?'],
  },
  companies: {
    title: 'Ask Matthew AI about companies',
    topic: 'clients and balances',
    summaryLabel: 'Summarize companies',
    placeholder: 'Ask about a customer, who owes you, or client activity…',
    suggestions: [
      'Which companies owe me the most?',
      'Who are my top customers?',
      'Which clients have overdue invoices?',
    ],
  },
  invoices: {
    title: 'Ask Matthew AI about invoices',
    topic: 'sales invoices',
    summaryLabel: 'Summarize invoices',
    placeholder: 'Ask about invoices, overdue amounts or specific customers…',
    suggestions: ['Which invoices are overdue?', 'Who owes me the most?', 'Summarize invoice activity this month'],
  },
  quotations: {
    title: 'Ask Matthew AI about quotations',
    topic: 'quotations and opportunities',
    summaryLabel: 'Summarize quotations',
    placeholder: 'Ask about open quotes, expiry dates or totals…',
    suggestions: [
      'Which quotations are still open?',
      'Which quotes are expiring soon?',
      "What's the value of my draft quotes?",
    ],
  },
  credit_notes: {
    title: 'Ask Matthew AI about credit notes',
    topic: 'credit notes issued',
    summaryLabel: 'Summarize credit notes',
    placeholder: 'Ask about credit notes, customers or totals…',
    suggestions: [
      'Summarize credit notes this year',
      'Which customers received the most credit?',
      'Are any credit notes still drafts?',
    ],
  },
  purchasing: {
    title: 'Ask Matthew AI about purchasing',
    topic: 'supplier bills, expenses and purchase orders',
    summaryLabel: 'Summarize purchasing',
    placeholder: 'Ask about suppliers, bills, orders or spending…',
    suggestions: ['What do I owe suppliers?', 'Summarize purchasing this month', 'Which bills are overdue?'],
  },
  purchase_orders: {
    title: 'Ask Matthew AI about purchase orders',
    topic: 'purchase orders',
    summaryLabel: 'Summarize orders',
    placeholder: 'Ask about open orders, approvals or deliveries…',
    suggestions: [
      'Which orders are awaiting approval?',
      "Which orders haven't been received?",
      "What's the value of open orders?",
    ],
  },
  suppliers: {
    title: 'Ask Matthew AI about suppliers',
    topic: 'suppliers and what you owe them',
    summaryLabel: 'Summarize suppliers',
    placeholder: 'Ask about a supplier, bills or spending…',
    suggestions: ['Who do I owe the most?', 'Summarize my suppliers', 'Which suppliers did I spend most with?'],
  },
  bills: {
    title: 'Ask Matthew AI about supplier bills',
    topic: 'supplier bills and amounts owed',
    summaryLabel: 'Summarize bills',
    placeholder: 'Ask about unpaid bills, due dates or suppliers…',
    suggestions: ['Which bills are unpaid?', 'What do I owe suppliers this month?', 'Which bills are overdue?'],
  },
  expenses: {
    title: 'Ask Matthew AI about expenses',
    topic: 'recorded expenses and categories',
    summaryLabel: 'Summarize expenses',
    placeholder: 'Ask what you spent, by category, payee or period…',
    suggestions: ['What did I spend this month?', 'Show my biggest recent expenses', 'What did I spend on fuel?'],
  },
  payments: {
    title: 'Ask Matthew AI about payments',
    topic: 'customer payments received',
    summaryLabel: 'Summarize payments',
    placeholder: 'Ask who paid, how much came in, or for a period…',
    suggestions: ['How much did I receive this month?', 'Who paid the most?', 'Summarize recent payments'],
  },
  stock: {
    title: 'Ask Matthew AI about stock',
    topic: 'stock and catalog items',
    summaryLabel: 'Summarize stock',
    placeholder: 'Ask about stock levels, low items or catalog value…',
    suggestions: ['Which items are out of stock?', 'What is my stock worth?', 'List my catalog items'],
  },
  projects: {
    title: 'Ask Matthew AI about projects',
    topic: 'projects, budgets and deadlines',
    summaryLabel: 'Summarize projects',
    placeholder: 'Ask about active projects, deadlines or budgets…',
    suggestions: ['What projects are active?', 'Which projects are over budget?', 'Which projects are ending soon?'],
  },
  tasks: {
    title: 'Ask Matthew AI about tasks',
    topic: 'your tasks and deadlines',
    summaryLabel: 'Summarize my tasks',
    placeholder: 'Ask what is due, overdue or high priority…',
    suggestions: ['What tasks are overdue?', "What's due this week?", 'Show my high-priority tasks'],
  },
  payroll: {
    title: 'Ask Matthew AI about payroll',
    topic: 'payroll runs and employee counts',
    summaryLabel: 'Summarize payroll',
    placeholder: 'Ask about recent pay runs, statuses or employee counts…',
    suggestions: [
      'How many active employees do I have?',
      'Summarize the last pay run',
      'Which pay runs are not paid yet?',
    ],
  },
  tax: {
    title: 'Ask Matthew AI about tax figures',
    topic: 'tax-relevant income, VAT and expenses',
    summaryLabel: 'Summarize tax figures',
    placeholder: 'Ask about billed income, VAT charged or expenses for a period…',
    suggestions: [
      'Summarize income and VAT for this year',
      'What expenses did I record this year?',
      'Which invoices have VAT charged?',
    ],
  },
  budgeting: {
    title: 'Ask Matthew AI about spending',
    topic: 'spending, categories and cash flow',
    summaryLabel: 'Summarize spending',
    placeholder: 'Ask about spending by category, trends or cash flow…',
    suggestions: [
      'What did I spend this month?',
      'Which expense categories are highest?',
      'How much have I billed this month?',
    ],
  },
};

const SURFACE_BY_PATH: Record<string, AssistantQuickSurface> = {
  '/app/companies': 'companies',
  '/app/documents/invoices': 'invoices',
  '/app/documents/quotations': 'quotations',
  '/app/documents/credit-notes': 'credit_notes',
  '/app/quotations': 'quotations',
  '/app/finance/summary': 'purchasing',
  '/app/documents/purchase-orders': 'purchase_orders',
  '/app/companies/suppliers': 'suppliers',
  '/app/finance/bills': 'bills',
  '/app/finance/expenses': 'expenses',
  '/app/finance/accounts': 'expenses',
  '/app/finance/payments': 'payments',
  '/app/items': 'stock',
  '/app/projects': 'projects',
  '/app/tasks': 'tasks',
  '/app/payroll/overview': 'payroll',
  '/app/tax/overview': 'tax',
  '/app/budgeting': 'budgeting',
};

export function quickAskSurfaceForPath(pathname: string): AssistantQuickSurface | null {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  if (normalized.startsWith('/app/finance/expenses/accounts')) return 'expenses';
  if (normalized.startsWith('/app/companies/suppliers/')) return 'suppliers';
  return SURFACE_BY_PATH[normalized] ?? null;
}
