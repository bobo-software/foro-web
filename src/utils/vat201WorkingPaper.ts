import type { VatReport } from '../types/vatReport';

export interface Vat201WorkingPaperRow {
  field: string;
  description: string;
  amount: number;
  note: string;
}

export const VAT201_WORKING_PAPER_DISCLAIMER =
  'Manual-capture working paper only — NOT a SARS eFiling upload file. Foro does not file with SARS. Enter field values on eFiling or give this schedule to your accountant. Verify assumptions and add omitted sections (diesel fields 21–38, vendor/contact/VDP/practitioner details, PRN and declaration).';

/**
 * Maps Foro's document-based VAT control totals to official SARS VAT201 field
 * numbers (GEN-ELEC-04-G01 Rev 9). This is a manual-capture working paper, not
 * an eFiling upload format. Fields Foro does not split out are exported as 0
 * with a note (capital goods, accommodation, exports, adjustments, diesel).
 */
export function buildVat201WorkingPaper(report: VatReport): {
  officialRows: Vat201WorkingPaperRow[];
  memoRows: Vat201WorkingPaperRow[];
} {
  const v = report.vat201;
  const zero = (field: string, description: string, note: string): Vat201WorkingPaperRow => ({
    field,
    description,
    amount: 0,
    note,
  });
  const officialRows: Vat201WorkingPaperRow[] = [
    {
      field: '1',
      description: 'Standard rate supplies (excluding capital goods and accommodation)',
      amount: v.salesStandardNet,
      note: 'All Foro standard-rated supplies excluding VAT; capital goods/accommodation are not separately captured.',
    },
    zero(
      '1A',
      'Standard rate supplies — capital goods and/or services (VAT inclusive)',
      'Not separately captured; included in field 1.',
    ),
    {
      field: '2',
      description: 'Zero-rated supplies (excluding exports)',
      amount: v.salesZeroRated,
      note: 'Foro does not split exports; all zero-rated supplies are included here.',
    },
    zero('2A', 'Zero-rated supplies — exported goods', 'Not separately captured; included in field 2.'),
    {
      field: '3',
      description: 'Exempt supplies and non-supplies',
      amount: Math.round((v.salesExempt + v.salesOutOfScope) * 100) / 100,
      note: `Exempt ${v.salesExempt.toFixed(2)} plus out-of-scope/non-supplies ${v.salesOutOfScope.toFixed(2)}.`,
    },
    {
      field: '4',
      description: 'Output VAT on field 1',
      amount: v.outputVatStandard,
      note: 'Actual VAT on standard-rated supplies; verify against field 1 × 15/115.',
    },
    zero('4A', 'Output VAT on field 1A', 'No separate capital-goods supplies captured.'),
    zero('5', 'Accommodation supplied for more than 28 days (excluding VAT)', 'Not separately captured.'),
    zero('6', '60% of field 5', 'Calculated from field 5 (zero in Foro).'),
    zero('7', 'Accommodation supplied for 28 days or less (excluding VAT)', 'Not separately captured.'),
    zero('8', 'Sum of fields 6 and 7', 'Calculated from fields 6 and 7.'),
    zero('9', 'Output VAT on accommodation (field 8 × 15%)', 'Calculated from field 8.'),
    zero('10', 'Change in use and export of second-hand goods', 'Not tracked in Foro VAT report.'),
    zero('11', 'VAT on field 10', 'Calculated from field 10.'),
    zero(
      '12',
      'Other and imported services',
      'Not tracked separately; imported services/reverse-charge adjustments must be added manually.',
    ),
    {
      field: '13',
      description: 'Total output VAT (fields 4 + 4A + 9 + 11 + 12)',
      amount: v.totalOutputVat,
      note: 'From Foro output VAT total; agrees with field 4 when fields 4A/9/11/12 are zero.',
    },
    zero('14', 'Capital goods and/or services supplied to you (input VAT)', 'Not separately captured; included in field 15.'),
    zero('14A', 'Capital goods imported by you (input VAT)', 'Not separately captured.'),
    {
      field: '15',
      description: 'Other goods and/or services supplied to you (input VAT)',
      amount: v.inputVatStandard,
      note: 'Standard-rated bills/expenses input VAT; capital/import split not captured.',
    },
    zero('15A', 'Other goods imported by you (input VAT)', 'Not separately captured.'),
    zero('16', 'Change in use (input VAT)', 'Not tracked in Foro VAT report.'),
    zero('17', 'Bad debts (input VAT)', 'Not tracked in Foro VAT report.'),
    zero('18', 'Other (input VAT)', 'Not tracked in Foro VAT report.'),
    {
      field: '19',
      description: 'Total input VAT (fields 14 + 14A + 15 + 15A + 16 + 17 + 18)',
      amount: v.totalInputVat,
      note: 'From Foro input VAT total.',
    },
    {
      field: '20',
      description: 'VAT payable / (refundable) (field 13 − field 19)',
      amount: v.vatPayable,
      note: 'Positive = payable; negative = refundable.',
    },
  ];
  const memoRows: Vat201WorkingPaperRow[] = [
    {
      field: 'Memo',
      description: 'Total supplies (internal control total)',
      amount: v.totalSupplies,
      note: 'Not an official VAT201 field; reconciles standard + zero + exempt + out-of-scope supplies.',
    },
    {
      field: 'Memo',
      description: 'Standard rate purchases excluding VAT (working paper)',
      amount: v.purchasesStandardNet,
      note: 'Not an official VAT201 field.',
    },
    {
      field: 'Memo',
      description: 'Zero-rated purchases (working paper)',
      amount: v.purchasesZeroRated,
      note: 'Not an official VAT201 field.',
    },
    {
      field: 'Memo',
      description: 'Exempt purchases (working paper)',
      amount: v.purchasesExempt,
      note: 'Not an official VAT201 field.',
    },
    {
      field: 'Memo',
      description: 'Out-of-scope supplies (included in field 3)',
      amount: v.salesOutOfScope,
      note: 'Internal split; included in field 3.',
    },
    {
      field: 'Memo',
      description: 'Out-of-scope purchases (no input VAT claimed)',
      amount: v.purchasesOutOfScope,
      note: 'Not an official VAT201 field.',
    },
  ];
  return { officialRows, memoRows };
}
