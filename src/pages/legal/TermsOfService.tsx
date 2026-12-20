import { LegalList, LegalPageShell, LegalSection } from './LegalPageShell';

const CONTACT_EMAIL = 'account@contact.bobosoftware.co.za';

export function TermsOfService() {
  return (
    <LegalPageShell
      title="Terms of Service"
      path="/terms"
      description="Terms and conditions for using Foro, including accounts, subscriptions, billing, acceptable use and liability."
    >
      <LegalSection title="1. Agreement to these terms">
        <p>
          These Terms of Service (“Terms”) govern your access to and use of Foro, operated by Bobo Softwares. By
          creating an account, accessing Foro or using any feature, you agree to these Terms. If you use Foro for a
          business, you confirm that you are authorised to bind that business to these Terms.
        </p>
      </LegalSection>

      <LegalSection title="2. The service">
        <p>
          Foro provides cloud tools for quotations, invoices, credit notes, payments, client statements, purchasing,
          expenses, suppliers, projects, tasks, time tracking, payroll and related document workflows. Features may be
          added, changed or discontinued over time.
        </p>
        <p>
          Foro is not an accounting, legal, tax or financial adviser. You are responsible for the accuracy of the
          information you enter, your tax and VAT records, and for deciding whether Foro meets your legal and business
          requirements.
        </p>
      </LegalSection>

      <LegalSection title="3. Accounts and security">
        <p>
          You must provide accurate account information, keep your login credentials confidential and notify us promptly
          if you suspect unauthorised access. Business owners control which team members can access a business and can
          grant or revoke roles. You must have the necessary authority before uploading your own or anyone else’s
          information, including customer and employee details.
        </p>
      </LegalSection>

      <LegalSection title="4. Subscriptions, fees and billing">
        <LegalList>
          <li>
            Foro offers a free plan and paid plans displayed on our pricing page. Prices are shown in South African rand
            (ZAR), with any applicable taxes as displayed at checkout.
          </li>
          <li>
            Paid subscriptions are billed in advance on a monthly or yearly basis through our payment provider,
            currently Paystack. Subscriptions renew automatically unless cancelled before the next billing date.
          </li>
          <li>
            You can cancel a paid subscription from the Billing section of the app. Cancellation stops future renewal;
            access continues until the end of the period already paid for, unless stated otherwise.
          </li>
          <li>
            Fees already paid are non-refundable unless required by applicable law or stated otherwise in writing by us.
          </li>
          <li>
            We may change plan prices or features on reasonable notice. Changes will not apply retrospectively to a
            period already paid for.
          </li>
          <li>
            If a payment fails, we may retry it or limit paid features until the amount is settled. You remain
            responsible for amounts due.
          </li>
        </LegalList>
      </LegalSection>

      <LegalSection title="5. Your content and data">
        <p>
          You keep ownership of the business records, files and other content you upload to Foro. You grant us a limited
          licence to host, copy, process, transmit and display that content only as needed to provide and secure the
          service and as described in our Privacy Policy.
        </p>
        <p>
          Your business is responsible for the lawfulness of the customer, supplier and employee information it uploads
          and for obtaining required consents. Where your business is the responsible party under POPIA, Foro acts as
          its operator/processor and will process personal information only on its instructions and in line with our
          Privacy Policy.
        </p>
      </LegalSection>

      <LegalSection title="6. Acceptable use">
        <p>You must not, and must not allow anyone else to:</p>
        <LegalList>
          <li>
            Use Foro for unlawful, fraudulent, misleading or infringing activities, or to send spam or unsolicited
            communications.
          </li>
          <li>Attempt to access another user’s account, portal, statement or signing link without authorisation.</li>
          <li>Interfere with, overload, probe or bypass the security or availability of Foro or its infrastructure.</li>
          <li>
            Scrape, copy, resell, sublicense or reverse engineer the service or its software, except as permitted by
            law.
          </li>
          <li>Upload malware, harmful code or content that infringes third-party rights.</li>
        </LegalList>
        <p>We may suspend or terminate access if we reasonably believe these rules have been breached.</p>
      </LegalSection>

      <LegalSection title="7. Third-party services">
        <p>
          Foro relies on third-party providers for services such as hosting, email delivery, file storage, address
          lookup, error monitoring and payments. Those providers may have their own terms and privacy policies. We are
          not responsible for third-party services we do not control, but we take reasonable care when selecting them.
        </p>
      </LegalSection>

      <LegalSection title="8. Electronic records and signatures">
        <p>
          Documents, emails, invites, portal links and electronic signatures created through Foro are intended to record
          the communications and intentions of the parties using them. You are responsible for ensuring that electronic
          records and signatures meet the legal requirements applicable to your transactions.
        </p>
      </LegalSection>

      <LegalSection title="9. Intellectual property">
        <p>
          Foro, including its software, design, brand, text and underlying technology, is owned by or licensed to Bobo
          Softwares and its licensors. Except for the limited right to use the service under these Terms, no rights are
          transferred to you. If you send us suggestions or feedback, we may use it without restriction or obligation.
        </p>
      </LegalSection>

      <LegalSection title="10. Availability and changes">
        <p>
          We aim to keep Foro available and reliable, but we do not guarantee uninterrupted or error-free access. We may
          perform maintenance, update features or experience interruptions. We may suspend or end the service for
          operational, security or legal reasons, and will give reasonable notice where practicable.
        </p>
      </LegalSection>

      <LegalSection title="11. Disclaimers and limitation of liability">
        <p>
          To the maximum extent permitted by law, Foro is provided “as is” and “as available”, and we disclaim implied
          warranties of merchantability, fitness for a particular purpose and non-infringement. Nothing in these Terms
          limits rights that cannot lawfully be excluded, including under the Consumer Protection Act 68 of 2008 where
          applicable.
        </p>
        <p>
          To the maximum extent permitted by law, we are not liable for indirect, incidental, special or consequential
          loss, loss of profits, revenue, goodwill or data, or business interruption. Our total liability for claims
          relating to the service is limited to the fees you paid to Foro for the service in the 12 months before the
          event giving rise to the claim.
        </p>
      </LegalSection>

      <LegalSection title="12. Indemnity">
        <p>
          You indemnify and hold harmless Foro, Bobo Softwares and their officers, employees and agents from claims,
          losses, liabilities and reasonable costs arising from your uploaded content, your use of the service in breach
          of these Terms or applicable law, or your infringement of another person’s rights.
        </p>
      </LegalSection>

      <LegalSection title="13. Suspension and termination">
        <p>
          You may stop using Foro at any time. We may suspend or terminate your account if you breach these Terms, fail
          to pay amounts due, or if required by law. On termination, your right to access the service ends. You should
          export any records you need before your account is closed; we may delete data in line with our Privacy Policy.
        </p>
      </LegalSection>

      <LegalSection title="14. Governing law and disputes">
        <p>
          These Terms are governed by the laws of the Republic of South Africa. Before starting formal proceedings,
          please contact us at the email below so we can try to resolve the issue in good faith. Subject to applicable
          law, the courts of South Africa have jurisdiction over disputes arising from these Terms.
        </p>
      </LegalSection>

      <LegalSection title="15. General">
        <p>
          If any part of these Terms is found unenforceable, the remaining parts continue to apply. A failure to enforce
          a provision is not a waiver of it. We may update these Terms by publishing a revised version on this page;
          your continued use after the update means you accept the revised Terms. These Terms, together with our Privacy
          Policy, form the whole agreement between you and us regarding Foro.
        </p>
      </LegalSection>

      <LegalSection title="16. Contact us">
        <p>
          Questions about these Terms? Email{' '}
          <a
            className="font-medium text-indigo-600 underline hover:text-indigo-500 dark:text-indigo-400"
            href={`mailto:${CONTACT_EMAIL}`}
          >
            {CONTACT_EMAIL}
          </a>
          .
        </p>
      </LegalSection>
    </LegalPageShell>
  );
}
