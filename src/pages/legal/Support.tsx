import { Link } from 'react-router-dom';
import { LegalList, LegalPageShell, LegalSection } from './LegalPageShell';

const CONTACT_EMAIL = 'account@contact.bobosoftware.co.za';

export function Support() {
  return (
    <LegalPageShell
      title="Support"
      path="/support"
      description="Get help with your Foro account, billing, data or technical issues, and find our legal and account deletion links."
    >
      <LegalSection title="Contact support">
        <p>
          Need help with Foro? Email{' '}
          <a
            className="font-medium text-indigo-600 underline hover:text-indigo-500 dark:text-indigo-400"
            href={`mailto:${CONTACT_EMAIL}`}
          >
            {CONTACT_EMAIL}
          </a>{' '}
          and include the email address linked to your account. We usually respond within two business days.
        </p>
      </LegalSection>

      <LegalSection title="Common requests">
        <LegalList>
          <li>
            <strong className="font-medium text-slate-800 dark:text-slate-200">Sign-in or password issues:</strong>{' '}
            use the “Forgot password” link on the sign-in screen, or contact us from your registered email address.
          </li>
          <li>
            <strong className="font-medium text-slate-800 dark:text-slate-200">Billing and subscriptions:</strong>{' '}
            email us with your business name and the email address on the account.
          </li>
          <li>
            <strong className="font-medium text-slate-800 dark:text-slate-200">Delete your account or data:</strong>{' '}
            follow the steps on our{' '}
            <Link
              to="/account-deletion"
              className="font-medium text-indigo-600 underline hover:text-indigo-500 dark:text-indigo-400"
            >
              Account deletion page
            </Link>
            .
          </li>
          <li>
            <strong className="font-medium text-slate-800 dark:text-slate-200">Privacy questions:</strong> see our{' '}
            <Link
              to="/privacy"
              className="font-medium text-indigo-600 underline hover:text-indigo-500 dark:text-indigo-400"
            >
              Privacy Policy
            </Link>
            .
          </li>
        </LegalList>
      </LegalSection>

      <LegalSection title="Legal links">
        <LegalList>
          <li>
            <Link
              to="/privacy"
              className="font-medium text-indigo-600 underline hover:text-indigo-500 dark:text-indigo-400"
            >
              Privacy Policy
            </Link>
          </li>
          <li>
            <Link
              to="/terms"
              className="font-medium text-indigo-600 underline hover:text-indigo-500 dark:text-indigo-400"
            >
              Terms of Service
            </Link>
          </li>
          <li>
            <Link
              to="/account-deletion"
              className="font-medium text-indigo-600 underline hover:text-indigo-500 dark:text-indigo-400"
            >
              Delete your account or data
            </Link>
          </li>
        </LegalList>
      </LegalSection>
    </LegalPageShell>
  );
}
