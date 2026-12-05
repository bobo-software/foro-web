import type { Business } from '../types/business';
import type { BankingDetails } from '../types/bankingDetails';
import { formatBankingDetails } from '../types/bankingDetails';
import BankingDetailsService from '../services/bankingDetailsService';

/**
 * `loadBusinessBranding` on foro-api (statement portal, received documents,
 * document signing) embeds the primary account as a camelCase `bankingDetails`
 * object on the business payload, whereas foro-web's `Business` type still
 * carries the legacy free-text `banking_details` string.
 */
type BusinessWithEmbeddedBanking = Business & { bankingDetails?: BankingDetails | null };

function activePrimaryFirst(rows: BankingDetails[]): BankingDetails[] {
  return [...rows]
    .filter((row) => row.is_active !== false)
    .sort((a, b) => Number(Boolean(b.is_primary)) - Number(Boolean(a.is_primary)));
}

/**
 * Renders one or more accounts as the single text block the PDF templates
 * expect under "Banking Details" (blank line between accounts).
 */
export function bankingDetailsToText(rows: BankingDetails[]): string | undefined {
  const ordered = activePrimaryFirst(rows);
  if (ordered.length === 0) return undefined;

  return ordered
    .map((row) => {
      const lines = formatBankingDetails(row);
      return (row.label ? [row.label, ...lines] : lines).join('\n');
    })
    .join('\n\n');
}

/**
 * Banking block for a generated quotation/invoice PDF.
 *
 * Admin pages read banking from the `banking_details` table (user-scoped first,
 * then company-scoped — see BusinessDocumentContextStore), but PDFs used to read
 * only the legacy `business.banking_details` string, which foro-api never fills.
 * This resolves the same account(s) the on-screen document shows.
 */
export async function resolveBusinessBankingDetailsText(
  business?: Business | null,
): Promise<string | undefined> {
  if (!business) return undefined;
  if (business.banking_details?.trim()) return business.banking_details;

  const embedded = (business as BusinessWithEmbeddedBanking).bankingDetails;
  if (embedded) return bankingDetailsToText([embedded]);

  try {
    const scoped =
      business.user_id != null
        ? await BankingDetailsService.findByUserId(business.user_id)
        : business.id != null
          ? await BankingDetailsService.findByCompanyId(business.id)
          : [];

    const rows =
      scoped.length === 0 && business.id != null
        ? await BankingDetailsService.findByCompanyId(business.id)
        : scoped;

    return bankingDetailsToText(rows);
  } catch {
    return undefined;
  }
}
