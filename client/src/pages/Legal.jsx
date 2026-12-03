import { Link } from 'react-router-dom'
import AppHeader from '../components/AppHeader'

// CHANGE THESE before you launch.
const CONTACT_EMAIL = 'support@your-domain.com'
const COUNTRY = '[your country]'
const UPDATED = '26 November 2026'

function Page({ title, children }) {
  return (
    <div className="min-h-dvh bg-slate-50">
      <AppHeader />
      <main className="mx-auto max-w-3xl px-6 py-12">
        <h1 className="text-3xl font-semibold tracking-tight text-slate-900">{title}</h1>
        <p className="mt-2 text-sm text-slate-500">Last updated: {UPDATED}</p>
        <div className="mt-8 space-y-8 text-slate-700">{children}</div>
        <p className="mt-12 text-sm text-slate-500">
          <Link to="/terms" className="font-medium text-blue-600 hover:underline">Terms of Service</Link>
          {' · '}
          <Link to="/privacy" className="font-medium text-blue-600 hover:underline">Privacy Policy</Link>
        </p>
      </main>
    </div>
  )
}

function Section({ title, children }) {
  return (
    <section>
      <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
      <div className="mt-2 space-y-3 leading-relaxed">{children}</div>
    </section>
  )
}

export function Terms() {
  return (
    <Page title="Terms of Service">
      <Section title="1. The service">
        <p>
          FileForge lets you convert and compress files such as images, PDFs and Word documents. By
          using the site or creating an account you agree to these terms.
        </p>
      </Section>
      <Section title="2. Accounts and limits">
        <p>
          You can try the image tools without an account. Downloading files requires a free account,
          and email and password accounts must verify their email address first. Each plan has a daily
          limit on conversions and a maximum file size, shown on the Pricing page. We may change the
          limits and may restrict or disable accounts that abuse the service.
        </p>
      </Section>
      <Section title="3. Your files">
        <p>
          You keep all rights to your files. We process them only to provide the conversion you asked
          for. Uploaded files are deleted right after processing, and results are deleted from our
          server after 1 hour. Keep your own copy of anything important. We cannot recover deleted
          files.
        </p>
        <p>
          Do not upload files you have no right to use, files that are illegal, or files meant to harm
          other people or systems (for example malware). We cannot promise that every conversion will
          look identical to the original.
        </p>
      </Section>
      <Section title="4. Premium">
        <p>
          Premium is paid in advance for one month or one year and does not renew automatically. When it
          ends, your account returns to the Free plan. Payments are handled by Paystack. Once Premium
          is active, payments are generally not refundable, except where the law requires. If something
          went wrong with a payment, contact us at {CONTACT_EMAIL}.
        </p>
      </Section>
      <Section title="5. Availability and liability">
        <p>
          The service is provided as it is, without guarantees that it will always be available or free
          of errors. To the extent the law allows, we are not responsible for losses that result from
          using the service, including lost or damaged files.
        </p>
      </Section>
      <Section title="6. Ending your use">
        <p>
          You can delete your account at any time from the Account page. We can suspend access if these
          terms are broken.
        </p>
      </Section>
      <Section title="7. Changes and law">
        <p>
          We may update these terms and will change the date above when we do. These terms are governed
          by the laws of {COUNTRY}.
        </p>
      </Section>
      <Section title="8. Contact">
        <p>Questions about these terms: {CONTACT_EMAIL}</p>
      </Section>
    </Page>
  )
}

export function Privacy() {
  return (
    <Page title="Privacy Policy">
      <Section title="What we collect">
        <p><strong>Account details.</strong> Your name and email address, handled through Google Firebase Authentication. If you sign in with Google, we receive the name and email from your Google account.</p>
        <p><strong>Your files.</strong> Files are used only to perform the conversion you asked for. They are deleted right after processing, and the result is deleted after 1 hour. We do not look at the contents of your files.</p>
        <p><strong>Usage records.</strong> For each conversion we keep the tool used, the file name, file sizes, the time, your IP address and the approximate location worked out from it. These records are deleted after 30 days.</p>
        <p><strong>Guest visitors.</strong> If you use the site without an account, a random identifier is saved in your browser so we can apply the daily limit.</p>
        <p><strong>Payments.</strong> Payments are processed by Paystack. We keep a payment reference, the amount, the currency and the status. We never see or store your card or bank details.</p>
      </Section>
      <Section title="Why we use it">
        <p>
          To run the service, apply plan limits, prevent abuse, give you support, and confirm payments.
          We do not sell your data and we do not show advertising.
        </p>
      </Section>
      <Section title="Who can see it">
        <p>
          Site administrators can see account details, file names, usage records and approximate
          location, to help with support and to stop abuse. They cannot open your files. We also rely on
          service providers: Google Firebase for login, Paystack for payments, and our hosting
          provider.
        </p>
      </Section>
      <Section title="Storage in your browser">
        <p>
          We use your browser's storage to keep you logged in and to remember your guest identifier. We
          do not use advertising cookies.
        </p>
      </Section>
      <Section title="Your choices">
        <p>
          You can delete your account on the Account page. This removes your account, history and
          payment records from our database. Paystack keeps its own payment records under its own
          policy. To ask for a copy of your data or for any other request, email {CONTACT_EMAIL}.
        </p>
      </Section>
      <Section title="Changes and contact">
        <p>
          If we change this policy we will update the date above. Questions: {CONTACT_EMAIL}
        </p>
      </Section>
    </Page>
  )
}
