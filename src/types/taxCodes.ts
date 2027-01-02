export type TaxCode = 'standard' | 'zero' | 'exempt' | 'out_of_scope';

export const TAX_CODE_OPTIONS: { value: TaxCode; label: string }[] = [
  { value: 'standard', label: 'Standard (15%)' },
  { value: 'zero', label: 'Zero-rated (0%)' },
  { value: 'exempt', label: 'Exempt' },
  { value: 'out_of_scope', label: 'Out of scope' },
];

export const TAX_CODE_LABELS: Record<TaxCode, string> = {
  standard: 'Standard (15%)',
  zero: 'Zero-rated (0%)',
  exempt: 'Exempt',
  out_of_scope: 'Out of scope',
};

export const VAT_STANDARD_RATE = 15;

export function isTaxCode(value: unknown): value is TaxCode {
  return (
    value === 'standard' || value === 'zero' || value === 'exempt' || value === 'out_of_scope'
  );
}

export function taxRateForCode(code: TaxCode | undefined, standardRate = VAT_STANDARD_RATE): number {
  return code === undefined || code === 'standard' ? standardRate : 0;
}
