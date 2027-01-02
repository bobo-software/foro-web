import { useEffect, useState } from 'react';
import type { Invoice } from '../../types/invoice';
import type { RecurringInterval, RecurringIssueMode } from '../../types/recurringInvoice';
import recurringInvoiceService from '../../services/recurringInvoiceService';
import AppInputLabeled from '../forms/AppLabledInput';
import AppLabeledSelectInput from '../forms/AppLabledSelectInput';
import { AppModal } from './AppModal';
import { localDateISO } from '../../utils/localDateISO';
import { RECURRING_INTERVAL_OPTIONS, daysBetweenIsoDates } from '../../utils/recurringInvoice';

interface CreateRecurringInvoiceModalProps {
  invoice: Invoice;
  isOpen: boolean;
  onClose: () => void;
  onCreated: (templateId: number) => void;
}

const ISSUE_MODE_OPTIONS = [
  { value: 'draft', label: 'Draft — review each invoice before sending' },
  { value: 'sent', label: 'Issued — create each invoice as sent' },
] as const;

export function CreateRecurringInvoiceModal({
  invoice,
  isOpen,
  onClose,
  onCreated,
}: CreateRecurringInvoiceModalProps) {
  const [intervalType, setIntervalType] = useState<RecurringInterval>('monthly');
  const [nextRunDate, setNextRunDate] = useState(localDateISO());
  const [dueInDays, setDueInDays] = useState('30');
  const [endsOn, setEndsOn] = useState('');
  const [issueMode, setIssueMode] = useState<RecurringIssueMode>('draft');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setIntervalType('monthly');
    setNextRunDate(localDateISO());
    setDueInDays(String(daysBetweenIsoDates(invoice.issue_date, invoice.due_date)));
    setEndsOn('');
    setIssueMode('draft');
    setError(null);
    setSaving(false);
  }, [isOpen, invoice.id, invoice.issue_date, invoice.due_date]);

  const handleSave = async () => {
    if (invoice.id == null) return;
    const days = Number(dueInDays);
    if (!Number.isInteger(days) || days < 0 || days > 365) {
      setError('Due after must be a whole number of days between 0 and 365');
      return;
    }
    if (!nextRunDate) {
      setError('Choose the next invoice date');
      return;
    }
    if (endsOn && endsOn < nextRunDate) {
      setError('End date must be on or after the next invoice date');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const created = await recurringInvoiceService.createFromInvoice(invoice.id, {
        intervalType,
        nextRunDate,
        dueInDays: days,
        endsOn: endsOn || null,
        issueMode,
        status: 'active',
      });
      onCreated(created.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create recurring invoice');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppModal
      isOpen={isOpen}
      onClose={onClose}
      title="Make invoice recurring"
      subtitle={`${invoice.invoice_number} · ${invoice.customer_name}`}
      size="md"
      closeOnBackdrop={!saving}
      buttons={[
        { label: 'Cancel', onClick: onClose, variant: 'secondary', disabled: saving },
        {
          label: 'Create recurring template',
          onClick: () => void handleSave(),
          variant: 'primary',
          loading: saving,
          loadingLabel: 'Creating…',
        },
      ]}
    >
      <div className="space-y-3">
        <AppLabeledSelectInput
          label="Repeat"
          value={intervalType}
          options={[...RECURRING_INTERVAL_OPTIONS]}
          onChange={(e) => setIntervalType(e.target.value as RecurringInterval)}
          disabled={saving}
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <AppInputLabeled
            label="Next invoice date"
            type="date"
            value={nextRunDate}
            onChange={(e) => setNextRunDate(e.target.value)}
            disabled={saving}
          />
          <AppInputLabeled
            label="Due after (days)"
            type="number"
            value={dueInDays}
            onChange={(e) => setDueInDays(e.target.value)}
            min={0}
            max={365}
            disabled={saving}
          />
        </div>
        <AppInputLabeled
          label="End date (optional)"
          type="date"
          value={endsOn}
          onChange={(e) => setEndsOn(e.target.value)}
          disabled={saving}
        />
        <AppLabeledSelectInput
          label="Each generated invoice is"
          value={issueMode}
          options={[...ISSUE_MODE_OPTIONS]}
          onChange={(e) => setIssueMode(e.target.value as RecurringIssueMode)}
          disabled={saving}
        />
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Copies this invoice&apos;s customer details, lines and totals into a template. A daily job creates each
          due invoice automatically using the next available invoice number. Generated invoices are not emailed
          automatically yet.
        </p>
        {error && <p className="text-sm text-red-600">{error}</p>}
      </div>
    </AppModal>
  );
}
