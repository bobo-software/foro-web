export interface ComparisonRow {
  label: string;
  foro: string;
  competitor: string;
}

export interface Comparison {
  slug: string;
  competitor: string;
  title: string;
  description: string;
  intro: string;
  rows: ComparisonRow[];
  foroFit: string[];
  competitorFit: string[];
}

export const COMPARISONS: Comparison[] = [
  {
    slug: 'foro-vs-sage',
    competitor: 'Sage',
    title: 'Foro vs Sage — invoicing software for South African small businesses | Foro',
    description:
      'Comparing Foro and Sage for South African small businesses: quotes, invoices, payments, statements, VAT-ready documents, pricing and what to check before switching.',
    intro:
      'Sage is a well-known name in accounting, payroll and business software. Foro is a simpler, South Africa-focused workspace for quoting, invoicing, getting paid and sending client statements. Here is an honest look at which one fits a small business.',
    rows: [
      {
        label: 'Main focus',
        foro: 'Quotes → invoices → payments → client statements, with VAT-ready documents and Matthew AI.',
        competitor: 'Broad accounting, payroll and business-management software ecosystem.',
      },
      {
        label: 'Built for',
        foro: 'South African small businesses and the people who run them day to day.',
        competitor: 'Businesses of many sizes, including accountant-led and payroll-heavy setups.',
      },
      {
        label: 'Pricing currency',
        foro: 'Plans priced in rand (ZAR), with a free plan and no card required to start.',
        competitor: 'Depends on the Sage product and plan — check current pricing with Sage.',
      },
      {
        label: 'AI assistant',
        foro: 'Matthew AI can draft invoices from plain English, scan receipts and answer questions about your books.',
        competitor: 'Varies by product and plan.',
      },
      {
        label: 'Time to start',
        foro: 'Create an account and make your first invoice in minutes — free plan included.',
        competitor: 'Depends on the product; full accounting migrations can take longer.',
      },
    ],
    foroFit: [
      'You mainly need quotes, invoices, payments and statements, not a full accounting migration.',
      'You want transparent rand pricing and a free way to start.',
      'You want an AI assistant to help draft invoices and scan receipts.',
    ],
    competitorFit: [
      'You already run your accounting in Sage or your accountant works in Sage.',
      'You need deep accounting, payroll or inventory modules from one established vendor.',
      'You need advanced integrations that your accountant or finance team already relies on.',
    ],
  },
  {
    slug: 'foro-vs-xero',
    competitor: 'Xero',
    title: 'Foro vs Xero — simple invoicing for South African small businesses | Foro',
    description:
      'Comparing Foro and Xero for South African small businesses: invoicing, quotes, payments, statements, VAT-ready documents, pricing in rand and switching considerations.',
    intro:
      'Xero is a popular cloud accounting platform with strong bank feeds and a large app marketplace. Foro focuses on the everyday money workflow for South African small businesses — quotes, invoices, payments and client statements — without the complexity or cost of a full accounting suite.',
    rows: [
      {
        label: 'Main focus',
        foro: 'Quotes, invoices, payments, statements and practical AI help in one focused workspace.',
        competitor: 'Cloud accounting with bank feeds, reconciliation and a broad integrations marketplace.',
      },
      {
        label: 'Built for',
        foro: 'Small South African businesses that want to quote, invoice and get paid without a heavy setup.',
        competitor: 'Businesses and accountants that want full double-entry accounting and integrations.',
      },
      {
        label: 'Pricing currency',
        foro: 'Rand-denominated plans with a free plan — no card required to start.',
        competitor: 'Check Xero’s current plans and billing currency for South Africa on their website.',
      },
      {
        label: 'AI assistant',
        foro: 'Matthew AI drafts invoices, scans receipts and answers questions about your books.',
        competitor: 'Varies by plan and region.',
      },
      {
        label: 'Time to start',
        foro: 'Set up in minutes and start on the free plan.',
        competitor: 'Setup is generally more involved, especially for a full accounting migration.',
      },
    ],
    foroFit: [
      'You want a simple SA-focused tool for quotes, invoices, payments and statements.',
      'You’re a small business or sole trader who doesn’t need full accounting software yet.',
      'You want to start free and upgrade only when your business needs more.',
    ],
    competitorFit: [
      'You need full cloud accounting, bank reconciliation and an accountant-friendly ledger.',
      'You rely on Xero’s app marketplace or your accountant already works in Xero.',
      'You need advanced reporting and integrations across multiple systems.',
    ],
  },
  {
    slug: 'foro-vs-quickbooks',
    competitor: 'QuickBooks',
    title: 'Foro vs QuickBooks — invoicing & statements for South African businesses | Foro',
    description:
      'Comparing Foro and QuickBooks for South African small businesses: quotes, invoices, payments, client statements, VAT-ready documents, ZAR pricing and switching considerations.',
    intro:
      'QuickBooks is a widely used accounting and invoicing product from Intuit, with features that vary by plan and region. Foro is a South African-focused app for quotes, invoices, payments and statements, priced in rand with a free plan and an AI assistant built in.',
    rows: [
      {
        label: 'Main focus',
        foro: 'The quote-to-statement workflow for South African small businesses, with Matthew AI.',
        competitor: 'Accounting and invoicing software with a wide feature set across plans and regions.',
      },
      {
        label: 'Built for',
        foro: 'Small South African businesses that want clear rand pricing and a quick start.',
        competitor: 'Small businesses and accountants looking for accounting software from Intuit.',
      },
      {
        label: 'Pricing currency',
        foro: 'Plans priced in rand (ZAR) with a free plan.',
        competitor: 'Plans, pricing and availability vary by region — check QuickBooks’ current South African pricing.',
      },
      {
        label: 'AI assistant',
        foro: 'Matthew AI can draft invoices from plain English, scan receipts and answer book questions.',
        competitor: 'Features vary by plan and region.',
      },
      {
        label: 'VAT-ready documents',
        foro: 'Invoices, quotes and statements built for South African businesses, with VAT support.',
        competitor: 'VAT and tax features depend on the product and plan — confirm before switching.',
      },
    ],
    foroFit: [
      'You want a focused SA tool for quoting, invoicing, payments and statements.',
      'You want a free plan in rand and no card required to start.',
      'You want AI help drafting invoices and scanning receipts.',
    ],
    competitorFit: [
      'You need QuickBooks’ broader accounting, reporting or inventory features.',
      'Your accountant already uses QuickBooks and you want to stay in that ecosystem.',
      'You need specific integrations supported by your QuickBooks plan.',
    ],
  },
];
