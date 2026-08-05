import { prisma } from "@/lib/prisma";
import { TopBar } from "@/components/top-bar";
import Link from "next/link";

export default async function AboutPage() {
  const states = await prisma.connectorState.findMany();

  return (
    <>
      <TopBar breadcrumb={{ section: "Reference", title: "About" }} connectorStatuses={states.map((s) => s.status)} />
      <div className="flex-1 overflow-y-auto px-6 py-6 max-w-2xl">
        <h1 className="font-semibold text-xl text-text mb-1">Cadence</h1>
        <p className="text-sm text-text-muted mb-6">The commercial layer between Jira and a professional services P&amp;L.</p>

        <div className="flex flex-col gap-5 text-sm text-text-muted leading-relaxed">
          <p>
            <strong className="text-text">What this is.</strong> A working control tower for the Fraud &amp;
            Identity Professional Services practice at LexisNexis Risk Solutions, London Wall — built ahead of
            applying to <strong className="text-text">R114096</strong> (Project Manager, hybrid delivery role, up
            to 50% billable). It is not a submitted feature request, and not a claim about LexisNexis&apos;
            internal systems.
          </p>

          <p>
            <strong className="text-text">The problem it models.</strong> That role tracks customer delivery
            plans, dependencies, UAT, effort, project financials, billable utilisation, forecasting, and capacity —
            at up to 50% billable load. Jira holds the delivery work. Salesforce holds the sold deal. Neither holds
            rate cards, sold days, utilisation targets, or margin. Public research found no evidence of any named
            PSA product at this team, which means that reconciliation is currently done by hand. Cadence is that
            missing layer: it reads delivery and commercial data, computes a reproducible score from named facts,
            and lets a practice lead act on it.
          </p>

          <p>
            <strong className="text-text">Why it&apos;s worth trusting.</strong> Every number traces to a source
            record you can click through to — real Jira issues, a real Salesforce opportunity, both read live from
            actual developer accounts, not fabricated. Where something genuinely isn&apos;t evidenced (a named PSA
            vendor, a live Tempo connection), it&apos;s labeled simulated rather than dressed up to look complete.
            See <Link href="/methodology" className="text-accent hover:underline">Methodology</Link> for exactly
            how the score is built and what each evidence tier means.
          </p>

          <div className="rounded-md border border-border bg-surface-sunken/50 px-4 py-3">
            <div className="text-[11px] uppercase tracking-wide text-text-faint font-semibold mb-2">At a glance</div>
            <ul className="flex flex-col gap-1.5 text-xs text-text">
              <li>18 fictional engagements, 9 consultants, 14 months of history, 16-week forward capacity window</li>
              <li>Jira and Salesforce are live — real projects, issues, and opportunities in real developer accounts</li>
              <li>Tempo and the commercial ledger are simulated, honestly labeled, never branded as a real product</li>
              <li>Nine deterministic scoring rules, each showing named source records — never an opaque model score</li>
            </ul>
          </div>

          <p className="text-xs text-text-faint pt-2 border-t border-border">
            Built for a specific role, with its own numbers: the 50% billable target on the Intervention Queue
            comes directly from R114096&apos;s own text, and every commercial figure traces to LexisNexis&apos;
            published G-Cloud 14 rate card — not invented, not generic.
          </p>
        </div>
      </div>
    </>
  );
}
