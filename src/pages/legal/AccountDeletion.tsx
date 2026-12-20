import { Link } from 'react-router-dom';
import { LegalList, LegalPageShell, LegalSection } from './LegalPageShell';

const CONTACT_EMAIL = 'account@contact.bobosoftware.co.za';
const deletionMailto = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('Account deletion request')}`;

export function AccountDeletion() {
  return (
    <LegalPageShell
      title="Delete Your Account"
      path="/account-deletion"
      description="How to request deletion of your Foro account and personal information, and what happens to your data."
    >
      <LegalSection title="1. Request deletion">
        <p>
          <strong className="font-medium text-slate-800 dark:text-slate-200">In the Foro mobile app:</strong> open
          Settings, tap <strong className="font-medium text-slate-800 dark:text-slate-200">Delete account</strong>, enter
          your current password if your account has one, and confirm. Your account is deleted and you are signed out
          immediately.
        </p>
        <p>
          <strong className="font-medium text-slate-800 dark:text-slate-200">On the web or by email:</strong> email{' '}
          <a
            className="font-medium text-indigo-600 underline hover:text-indigo-500 dark:text-indigo-400"
            href={deletionMailto}
          >
            {CONTACT_EMAIL}
          </a>{' '}
          from the email address you use to sign in to Foro, using the subject “Account deletion request”.
        </p>
        <LegalList>
          <li>Send the request from the email address registered to your Foro account.</li>
          <li>Tell us whether you want your whole account deleted or only specific personal information.</li>
          <li>
            If you own a business workspace, tell us whether the workspace and its business records should also be
            deleted or transferred to another team member. We will confirm the scope with you before proceeding.
          </li>
        </LegalList>
        <p>
          We may ask you to verify your identity so that we do not delete the wrong account. We aim to action verified
          deletion requests within 30 days.
        </p>
      </LegalSection>

      <LegalSection title="2. What we delete">
        <p>Once your request is verified, we delete or de-identify:</p>
        <LegalList>
          <li>Your account profile, including your name, email address, phone number and password hash.</li>
          <li>Your connected Google and Apple sign-in links.</li>
          <li>Your refresh tokens, password-reset codes and connected Google/Apple sign-ins, which are removed.</li>
          <li>
            Personal information you asked us to delete, unless we must keep it for a legal, tax, accounting or
            security reason.
          </li>
        </LegalList>
      </LegalSection>

      <LegalSection title="3. What we may retain">
        <p>
          Some records may need to be kept after your account is closed, as explained in our{' '}
          <Link
            to="/privacy"
            className="font-medium text-indigo-600 underline hover:text-indigo-500 dark:text-indigo-400"
          >
            Privacy Policy
          </Link>
          :
        </p>
        <LegalList>
          <li>
            Business and tax records such as invoices, credit notes, payments and statements that a business is
            required by law to retain, or that are needed to resolve disputes or enforce agreements.
          </li>
          <li>
            Records belonging to a business workspace that another user controls, because that business is
            responsible for its own records.
          </li>
          <li>Backups, which are overwritten or deleted on their normal retention cycle.</li>
        </LegalList>
        <p>
          Where we retain information for these reasons, we limit it to what is required and keep it secure for as
          long as needed.
        </p>
      </LegalSection>

      <LegalSection title="4. Deleting specific data without closing your account">
        <p>
          You can delete individual customers, documents, expenses and other records from within Foro. To ask us to
          delete specific personal information from your account while keeping the account open, email{' '}
          <a
            className="font-medium text-indigo-600 underline hover:text-indigo-500 dark:text-indigo-400"
            href={`mailto:${CONTACT_EMAIL}`}
          >
            {CONTACT_EMAIL}
          </a>{' '}
          with details of what you want removed.
        </p>
      </LegalSection>

      <LegalSection title="5. More information">
        <p>
          Read our{' '}
          <Link
            to="/privacy"
            className="font-medium text-indigo-600 underline hover:text-indigo-500 dark:text-indigo-400"
          >
            Privacy Policy
          </Link>{' '}
          for how we handle personal information and your rights under POPIA, or visit our{' '}
          <Link
            to="/support"
            className="font-medium text-indigo-600 underline hover:text-indigo-500 dark:text-indigo-400"
          >
            Support page
          </Link>{' '}
          for other ways to reach us.
        </p>
      </LegalSection>
    </LegalPageShell>
  );
}
