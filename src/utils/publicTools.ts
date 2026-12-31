export type VatMode = 'add' | 'remove';

export interface VatBreakdown {
  excl: number;
  vat: number;
  incl: number;
}

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/** Adds VAT to an exclusive amount or extracts VAT from an inclusive amount. */
export function calculateVat(amount: number, ratePercent: number, mode: VatMode): VatBreakdown {
  const safeAmount = Number.isFinite(amount) && amount >= 0 ? amount : 0;
  const safeRate = Number.isFinite(ratePercent) && ratePercent >= 0 ? ratePercent : 0;
  const rate = safeRate / 100;

  if (mode === 'add') {
    const excl = round2(safeAmount);
    const vat = round2(excl * rate);
    return { excl, vat, incl: round2(excl + vat) };
  }

  const incl = round2(safeAmount);
  const excl = round2(incl / (1 + rate));
  return { excl, vat: round2(incl - excl), incl };
}

export interface InvoiceTemplateLine {
  description: string;
  quantity: number;
  unitPrice: number;
}

export interface InvoiceTemplateTotals {
  subtotal: number;
  vat: number;
  total: number;
}

/** Totals for the public invoice template generator (line prices exclude VAT). */
export function calculateInvoiceTemplateTotals(
  lines: InvoiceTemplateLine[],
  addVat: boolean,
  vatRatePercent = 15,
): InvoiceTemplateTotals {
  const subtotal = round2(
    lines.reduce((sum, line) => {
      const qty = Number.isFinite(line.quantity) && line.quantity > 0 ? line.quantity : 0;
      const price = Number.isFinite(line.unitPrice) && line.unitPrice > 0 ? line.unitPrice : 0;
      return sum + qty * price;
    }, 0),
  );
  const rate = Number.isFinite(vatRatePercent) && vatRatePercent >= 0 ? vatRatePercent : 0;
  const vat = addVat ? round2(subtotal * (rate / 100)) : 0;
  return { subtotal, vat, total: round2(subtotal + vat) };
}

export function formatZarTool(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `R ${safe.toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
