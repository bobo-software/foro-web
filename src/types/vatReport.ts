import type { TaxCode } from './taxCodes';

export interface VatCodeAmount {
  code: TaxCode;
  net: number;
  vat: number;
  gross: number;
  documents: number;
}

export interface VatReportSide {
  net: number;
  vat: number;
  gross: number;
  byCode: VatCodeAmount[];
}

export interface Vat201Summary {
  salesStandardNet: number;
  outputVatStandard: number;
  salesZeroRated: number;
  salesExempt: number;
  salesOutOfScope: number;
  totalSupplies: number;
  totalOutputVat: number;
  purchasesStandardNet: number;
  inputVatStandard: number;
  purchasesZeroRated: number;
  purchasesExempt: number;
  purchasesOutOfScope: number;
  totalInputVat: number;
  vatPayable: number;
}

export interface VatReport {
  businessId: number;
  periodStart: string;
  periodEnd: string;
  generatedAt: string;
  vatRegistered: boolean;
  /** Where the VAT-registered flag came from (FORO-31). */
  vatRegistrationSource?: 'tax_profile' | 'owner_company_vat_number' | 'not_configured';
  /** True when no business_tax_profiles row exists yet. */
  taxProfileMissing?: boolean;
  currency: string;
  output: VatReportSide;
  input: VatReportSide;
  vat201: Vat201Summary;
  warnings: string[];
}
