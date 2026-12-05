import { describe, expect, it } from 'vitest';
import { bankingDetailsToText } from './businessBankingDetails';
import type { BankingDetails } from '../types/bankingDetails';

function account(overrides: Partial<BankingDetails>): BankingDetails {
  return {
    id: 1,
    bank_name: 'First National Bank',
    account_number: '63213254707',
    ...overrides,
  };
}

describe('bankingDetailsToText', () => {
  it('returns undefined when there are no accounts', () => {
    expect(bankingDetailsToText([])).toBeUndefined();
  });

  it('renders the account fields the PDF block expects', () => {
    expect(
      bankingDetailsToText([
        account({
          account_holder: 'MKD CORESPANSERVICES',
          account_type: 'gold_business',
          branch_code: '250655',
        }),
      ]),
    ).toBe(
      [
        'Bank: First National Bank',
        'Account Holder: MKD CORESPANSERVICES',
        'Account Number: 63213254707',
        'Account Type: Gold Business Account',
        'Branch Code: 250655',
      ].join('\n'),
    );
  });

  it('prepends the label and orders the primary account first', () => {
    const text = bankingDetailsToText([
      account({ id: 2, bank_name: 'Capitec', is_primary: false }),
      account({ id: 1, bank_name: 'First National Bank', label: 'Primary Account', is_primary: true }),
    ]);

    expect(text?.startsWith('Primary Account\nBank: First National Bank')).toBe(true);
    expect(text).toContain('\n\nBank: Capitec');
  });

  it('skips inactive accounts', () => {
    const text = bankingDetailsToText([
      account({ id: 1, is_active: false }),
      account({ id: 2, bank_name: 'Standard Bank', is_active: true }),
    ]);

    expect(text).not.toContain('First National Bank');
    expect(text).toContain('Bank: Standard Bank');
  });
});
