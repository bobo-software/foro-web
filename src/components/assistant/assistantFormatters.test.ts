import { describe, expect, it } from 'vitest';
import type { AssistantAction, AssistantActionKind } from '../../types/assistant';
import {
  actionKindLabel,
  actionLinkLabel,
  deriveActionLink,
  extractionConfidenceInfo,
} from './assistantFormatters';

function action(overrides: Partial<AssistantAction>): AssistantAction {
  return {
    id: 1,
    conversationId: 1,
    messageId: null,
    kind: 'invoice_draft',
    payload: {},
    status: 'confirmed',
    resultEntityType: null,
    resultEntityId: null,
    expiresAt: '2026-12-20T00:00:00Z',
    createdAt: null,
    ...overrides,
  };
}

describe('assistantFormatters action labels and links', () => {
  it('labels every action kind', () => {
    const kinds: AssistantActionKind[] = [
      'invoice_draft',
      'quotation_draft',
      'expense',
      'bill',
      'mark_invoice_paid',
      'credit_note',
      'purchase_order',
      'invoice_update',
      'quotation_update',
      'account_update',
      'bank_action',
    ];
    for (const kind of kinds) {
      expect(actionKindLabel(kind)).not.toBe('Draft');
    }
  });

  it('links confirmed purchase orders and credit notes', () => {
    const po = action({
      kind: 'purchase_order',
      resultEntityType: 'purchase_order',
      resultEntityId: 42,
    });
    expect(deriveActionLink(po)).toBe('/app/documents/purchase-orders/42');
    expect(actionLinkLabel(po)).toBe('Open purchase order');

    const cn = action({
      kind: 'credit_note',
      resultEntityType: 'invoice',
      resultEntityId: 7,
    });
    expect(deriveActionLink(cn)).toBe('/app/invoices/7');
    expect(actionLinkLabel(cn)).toBe('Open credit note');

    const bank = action({
      kind: 'bank_action',
      resultEntityType: 'journal_entry',
      resultEntityId: 9,
    });
    expect(deriveActionLink(bank)).toBe('/app/accounting?tab=bank');
    expect(actionLinkLabel(bank)).toBe('Open bank reconciliation');
  });

  it('labels extraction confidence with tones and ignores invalid values', () => {
    expect(extractionConfidenceInfo(0.92)).toEqual({
      label: 'High extraction confidence (92%)',
      tone: 'high',
    });
    expect(extractionConfidenceInfo(0.7)).toMatchObject({ tone: 'medium' });
    expect(extractionConfidenceInfo(0.4)).toMatchObject({ tone: 'low' });
    expect(extractionConfidenceInfo(0.4).label).toContain('check the amounts carefully');
    expect(extractionConfidenceInfo(null)).toBeNull();
    expect(extractionConfidenceInfo(1.4)).toBeNull();
  });
});
