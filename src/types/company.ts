export type CompanyType = 'customer' | 'supplier' | 'both';

export const COMPANY_TYPE_LABELS: Record<CompanyType, string> = {
  customer: 'Customer',
  supplier: 'Supplier',
  both: 'Customer & supplier',
};

/**
 * Company types — client businesses (formerly "Customer")
 */

export interface Company {
  id?: number;
  user_id?: number;
  is_owner_company?: boolean;
  business_id?: number;
  /** Company / business name (primary identifier) */
  name: string;
  email?: string;
  phone?: string;
  address?: string;
  /** Alias for backward compatibility - maps to name */
  company_name?: string;
  /** Primary contact person at the company */
  contact_person?: string;
  /** Tax identification number */
  tax_id?: string;
  /** e.g. LLC, Corporation, Sole Proprietorship, Partnership */
  business_type?: string;
  /** Official business/company registration number */
  registration_number?: string;
  /** VAT registration number */
  vat_number?: string;
  /** Industry or sector */
  industry?: string;
  /** Company website */
  website?: string;
  notes?: string;
  /** File path for the company logo stored in MinIO */
  logo_url?: string;
  /** Selected document template id (defaults to 'classic') */
  document_template?: string;
  /** Whether to embed the company logo in generated PDFs */
  show_logo_on_documents?: boolean;
  /** Whether tax/VAT should be applied on this business's invoices and quotations */
  tax_enabled?: boolean;
  /** When true this customer never receives automatic overdue payment reminders */
  dunning_opt_out?: boolean;
  /** Paystack subaccount code (ACCT_...) customer invoice payments settle into */
  paystack_subaccount_code?: string | null;
  /** Trading relationship: customer (sales), supplier (purchasing), or both */
  company_type?: CompanyType;
  /** Set when imported from another Foro business — profile, address and banking are read-only while linked. */
  linked_business_id?: number | null;
  created_at?: string;
  updated_at?: string;
}

/** A Foro business found by exact email in "Import from Foro". */
export interface ForoBusinessMatch {
  source_business_id: number;
  name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  vat_number: string | null;
  registration_number: string | null;
  website: string | null;
  industry: string | null;
  /** Storage path of their logo — render with `CompanyLogo` */
  logo_url: string | null;
  has_banking_details: boolean;
  already_imported_company_id: number | null;
}

export interface CreateCompanyDto {
  user_id?: number;
  is_owner_company?: boolean;
  business_id?: number;
  name: string;
  email?: string;
  phone?: string;
  address?: string;
  company_name?: string;
  contact_person?: string;
  tax_id?: string;
  business_type?: string;
  registration_number?: string;
  vat_number?: string;
  industry?: string;
  website?: string;
  notes?: string;
  logo_url?: string;
  document_template?: string;
  show_logo_on_documents?: boolean;
  tax_enabled?: boolean;
  dunning_opt_out?: boolean;
  paystack_subaccount_code?: string | null;
  company_type?: CompanyType;
}

export function isSupplierCompany(company: Pick<Company, 'company_type'>): boolean {
  return company.company_type === 'supplier' || company.company_type === 'both';
}
