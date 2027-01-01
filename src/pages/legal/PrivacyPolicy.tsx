import { Link } from 'react-router-dom';
import { LegalList, LegalPageShell, LegalSection } from './LegalPageShell';

const CONTACT_EMAIL = 'account@contact.bobosoftware.co.za';

export function PrivacyPolicy() {
  return (
    <LegalPageShell
      title="Privacy Policy"
      path="/privacy"
      description="How Foro collects, uses, shares and protects personal information in line with South African privacy law (POPIA)."
    >
      <LegalSection title="1. Who we are">
        <p>
          Foro is a business management platform for quotes, invoices, credit notes, payments, client statements,
          purchasing, expenses, projects and payroll. Foro is operated by Bobo Softwares (“Foro”, “we”, “us” or “our”).
        </p>
        <p>
          This Privacy Policy explains how we collect, use, share and protect personal information when you use Foro,
          our website and related services. We process personal information in line with applicable South African law,
          including the Protection of Personal Information Act 4 of 2013 (POPIA).
        </p>
      </LegalSection>

      <LegalSection title="2. Information we collect">
        <p>
          We collect information you provide to us, information generated when you use Foro, and limited technical
          information:
        </p>
        <LegalList>
          <li>
            <strong className="font-medium text-slate-800 dark:text-slate-200">Account information:</strong> your name,
            email address, phone number, password (stored as a hash), role and the businesses you belong to.
          </li>
          <li>
            <strong className="font-medium text-slate-800 dark:text-slate-200">Business and customer records:</strong>{' '}
            company names, registration and VAT numbers, addresses, contact details, quotes, invoices, credit notes,
            payments, statements, projects, tasks, time entries, expenses and uploaded files such as logos or receipts.
          </li>
          <li>
            <strong className="font-medium text-slate-800 dark:text-slate-200">
              Employee and payroll information:
            </strong>{' '}
            if you use payroll features, information about your employees such as names, contact details, identity or
            tax numbers, banking details, pay, leave and tax records. Your business controls this information and is
            responsible for having a lawful basis to share it with us.
          </li>
          <li>
            <strong className="font-medium text-slate-800 dark:text-slate-200">
              Portal, signing and invite information:
            </strong>{' '}
            names, email addresses and one-time codes used to invite people, sign documents or give customers portal
            access, together with document activity and audit details.
          </li>
          <li>
            <strong className="font-medium text-slate-800 dark:text-slate-200">Technical information:</strong> IP
            address, browser and device type, timestamps, server logs, error reports and session or preference data
            stored in your browser.
          </li>
          <li>
            <strong className="font-medium text-slate-800 dark:text-slate-200">Subscription information:</strong> plan
            and billing status. Card payments are processed by our payment provider (currently Paystack); we do not
            store full card numbers.
          </li>
        </LegalList>
      </LegalSection>

      <LegalSection title="3. How we use personal information">
        <LegalList>
          <li>To create and manage accounts, authenticate users and maintain secure sessions.</li>
          <li>
            To provide the features you use, including creating documents, recording payments, sending emails or invites
            and operating portals.
          </li>
          <li>To process subscriptions, billing and payment confirmations through our payment provider.</li>
          <li>To provide support, respond to enquiries and send service or security notices.</li>
          <li>To monitor, secure, troubleshoot and improve the reliability and performance of Foro.</li>
          <li>
            To measure and improve our marketing campaigns where we run them (for example Google Ads and Meta
            advertising), and to understand how visitors find and use Foro.
          </li>
          <li>To comply with legal, tax, accounting and regulatory obligations and enforce our Terms of Service.</li>
        </LegalList>
        <p>
          We rely on the bases permitted by POPIA, including performing our contract with you, our legitimate interests
          in operating and securing Foro, your consent where required, and compliance with legal obligations.
        </p>
      </LegalSection>

      <LegalSection title="4. Sharing personal information">
        <p>We do not sell personal information. We share it only as needed to operate Foro:</p>
        <LegalList>
          <li>
            With service providers that help us host, store, secure, email and monitor Foro, including cloud hosting,
            database, file storage, email delivery, error monitoring and analytics providers.
          </li>
          <li>With Paystack and other payment providers to process subscriptions or payments.</li>
          <li>
            With analytics and advertising measurement providers (such as Google and Meta) when we run advertising
            campaigns, to measure conversions and improve our ads. These providers may set cookies or similar
            identifiers in your browser.
          </li>
          <li>With Google Maps/address services when you use address autocomplete or lookup features.</li>
          <li>
            <strong className="font-medium text-slate-800 dark:text-slate-200">Matthew AI:</strong> when
            you use the Matthew AI, the prompts you send, documents or images you upload, and voice recordings you
            submit for transcription are sent to our AI provider, DeepSeek, for processing (including document
            extraction, chat responses and speech-to-text). Audio recordings are processed for transcription and are
            not stored by Foro. DeepSeek processes this data on servers located outside South Africa, including in
            China. Where this involves personal information, we take reasonable steps required by POPIA (such as
            contractual safeguards and limiting what is sent to what is needed). If you do not want information
            processed by the Matthew AI, do not use the feature or upload documents to it.
          </li>
          <li>
            With people you choose to share it with, such as team members, invited users, customers receiving documents
            or portal links, or recipients of emails you send through Foro.
          </li>
          <li>
            With authorities or other parties where required by law, or to protect the rights, safety and security of
            Foro, our users or others.
          </li>
          <li>
            In connection with a merger, acquisition, reorganisation or sale of all or part of our business, subject to
            appropriate confidentiality.
          </li>
        </LegalList>
        <p>
          Some providers may process information outside South Africa, including our AI provider, DeepSeek, which
          processes Matthew AI prompts, uploaded documents and voice recordings in China. Where that happens, we
          take reasonable steps required by POPIA to protect the information, such as contractual safeguards with our
          providers.
        </p>
      </LegalSection>

      <LegalSection title="5. Retention and security">
        <p>
          We keep personal information for as long as your account is active and for the period afterwards that we
          reasonably need it to provide services, resolve disputes, meet legal record-keeping obligations or enforce
          agreements. After that we delete or de-identify it, or retain it in backups until they are overwritten.
        </p>
        <p>
          We use reasonable technical and organisational safeguards, including encrypted connections, hashed passwords,
          access controls and monitoring. No system can be guaranteed completely secure; please use a strong unique
          password and contact us promptly if you suspect unauthorised access to your account.
        </p>
      </LegalSection>

      <LegalSection title="6. Your rights">
        <p>Subject to POPIA, you may ask to:</p>
        <LegalList>
          <li>Confirm whether we hold your personal information and access a copy of it.</li>
          <li>Correct information that is inaccurate, incomplete or out of date.</li>
          <li>Delete or destroy information where there is no lawful reason for us to keep it.</li>
          <li>Object to processing based on legitimate interests, or ask us to restrict processing.</li>
          <li>Withdraw consent where processing is based on consent.</li>
        </LegalList>
        <p>
          If you use Foro through a business, your request may be better directed to that business, which controls the
          business records it uploaded. You can also complain to the Information Regulator of South Africa (
          <a
            className="font-medium text-indigo-600 underline hover:text-indigo-500 dark:text-indigo-400"
            href="https://inforeg.org.za"
            target="_blank"
            rel="noreferrer"
          >
            inforeg.org.za
          </a>
          ).
        </p>
      </LegalSection>

      <LegalSection title="7. Cookies and local storage">
        <p>
          Foro uses browser storage needed to keep you signed in, remember preferences such as dark mode and secure
          sessions. We also use privacy-friendly analytics and error monitoring to understand reliability and improve
          the service. When we run advertising campaigns, our advertising and measurement partners (such as Google
          Ads and Meta) may set cookies or similar identifiers in your browser to measure conversions and show more
          relevant ads. You can block or delete cookies in your browser settings; blocking them won’t stop you from
          using Foro.
        </p>
      </LegalSection>

      <LegalSection title="8. Children">
        <p>
          Foro is intended for businesses and is not directed at children. If you believe a child has given us personal
          information, please contact us and we will take appropriate steps to delete it.
        </p>
      </LegalSection>

      <LegalSection title="9. Changes to this policy">
        <p>
          We may update this policy as Foro changes or legal requirements change. We will publish the updated version on
          this page and update the “Last updated” date. Where changes are significant, we will take reasonable steps to
          make them known to you.
        </p>
      </LegalSection>

      <LegalSection title="10. Contact us">
        <p>
          For privacy questions or to exercise your rights, email{' '}
          <a
            className="font-medium text-indigo-600 underline hover:text-indigo-500 dark:text-indigo-400"
            href={`mailto:${CONTACT_EMAIL}`}
          >
            {CONTACT_EMAIL}
          </a>
          . For step-by-step instructions on deleting your account and data, see our{' '}
          <Link
            to="/account-deletion"
            className="font-medium text-indigo-600 underline hover:text-indigo-500 dark:text-indigo-400"
          >
            Account deletion page
          </Link>
          . We may need to verify your identity before acting on a request.
        </p>
      </LegalSection>
    </LegalPageShell>
  );
}
