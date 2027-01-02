import AppInputLabeled from '../forms/AppLabledInput';
import AppLabeledSelectInput from '../forms/AppLabledSelectInput';
import type { CreateInvoiceDto } from '../../types/invoice';
import { SUPPORTED_CURRENCIES } from '../../utils/currency';

const TERMS_OPTIONS = [
  { value: 'C.O.D', label: 'C.O.D (Cash on Delivery)' },
  { value: 'Net 7', label: 'Net 7 Days' },
  { value: 'Net 14', label: 'Net 14 Days' },
  { value: 'Net 30', label: 'Net 30 Days' },
  { value: 'Net 60', label: 'Net 60 Days' },
  { value: 'Due on Receipt', label: 'Due on Receipt' },
];

const DELIVERY_OPTIONS = [
  { value: 'collect', label: 'Collect' },
  { value: 'deliver', label: 'Deliver' },
];

const INVOICE_STATUS_OPTIONS = [
  { value: 'draft', label: 'Draft' },
  { value: 'sent', label: 'Sent' },
  { value: 'paid', label: 'Paid' },
  { value: 'cancelled', label: 'Cancelled' },
];

const CREDIT_NOTE_STATUS_OPTIONS = [
  { value: 'draft', label: 'Draft' },
  { value: 'sent', label: 'Sent' },
  { value: 'cancelled', label: 'Cancelled' },
];

interface InvoiceHeaderFieldsProps {
  isCreditNote: boolean;
  isProforma?: boolean;
  /** New documents get their number from the server on save (FORO-14). */
  numberReadOnly?: boolean;
  formData: Pick<CreateInvoiceDto, 'invoice_number' | 'order_number' | 'currency' | 'exchange_rate' | 'issue_date' | 'due_date' | 'status' | 'terms' | 'delivery_conditions'>;
  onChange: (field: keyof CreateInvoiceDto, value: unknown) => void;
}

export function InvoiceHeaderFields({
  isCreditNote,
  isProforma = false,
  numberReadOnly = false,
  formData,
  onChange,
}: InvoiceHeaderFieldsProps) {
  return (
    <div className="grid grid-cols-1 gap-x-4 gap-y-2 mb-2 md:grid-cols-4">
      <AppInputLabeled
        label={isCreditNote ? 'Credit note #' : isProforma ? 'Pro forma #' : 'Invoice #'}
        type="text"
        value={formData.invoice_number}
        onChange={(e) => onChange('invoice_number', e.target.value)}
        placeholder={numberReadOnly ? 'Assigned on save' : undefined}
        disabled={numberReadOnly}
        required={!numberReadOnly}
      />
      <AppInputLabeled
        label="Order #"
        type="text"
        value={formData.order_number || ''}
        onChange={(e) => onChange('order_number', e.target.value)}
        placeholder="PO number"
      />
      <AppLabeledSelectInput
        label="Currency"
        value={formData.currency || 'ZAR'}
        onChange={(e) => onChange('currency', e.target.value)}
        options={SUPPORTED_CURRENCIES}
      />
      <AppInputLabeled
        label="FX rate to base (optional)"
        type="number"
        min={0.00000001}
        step={0.00000001}
        value={formData.exchange_rate != null ? String(formData.exchange_rate) : ''}
        onChange={(e) =>
          onChange('exchange_rate', e.target.value ? parseFloat(e.target.value) : undefined)
        }
        placeholder="Auto from FX rates"
      />
      <AppInputLabeled
        label="Issue Date"
        type="date"
        value={formData.issue_date}
        onChange={(e) => onChange('issue_date', e.target.value)}
        required
      />
      <AppInputLabeled
        label={isProforma ? 'Valid until' : 'Due Date'}
        type="date"
        value={formData.due_date}
        onChange={(e) => onChange('due_date', e.target.value)}
        required
      />
      {!isProforma && (
        <AppLabeledSelectInput
          label="Status"
          value={formData.status}
          onChange={(e) => onChange('status', e.target.value)}
          options={isCreditNote ? CREDIT_NOTE_STATUS_OPTIONS : INVOICE_STATUS_OPTIONS}
        />
      )}
      <AppLabeledSelectInput
        label="Terms"
        value={formData.terms || ''}
        onChange={(e) => onChange('terms', e.target.value)}
        options={TERMS_OPTIONS}
        placeholder="Select terms..."
      />
      <AppLabeledSelectInput
        label="Delivery"
        value={formData.delivery_conditions || ''}
        onChange={(e) => onChange('delivery_conditions', e.target.value)}
        options={DELIVERY_OPTIONS}
        placeholder="Select..."
      />
    </div>
  );
}
