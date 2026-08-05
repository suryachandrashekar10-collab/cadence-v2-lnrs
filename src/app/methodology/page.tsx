import { prisma } from "@/lib/prisma";
import { TopBar } from "@/components/top-bar";

export default async function MethodologyPage() {
  const states = await prisma.connectorState.findMany();

  return (
    <>
      <TopBar breadcrumb={{ section: "Reference", title: "Methodology" }} connectorStatuses={states.map((s) => s.status)} />
      <div className="flex-1 overflow-y-auto px-6 py-6 max-w-2xl">
        <div className="flex flex-col gap-5 text-sm text-text-muted leading-relaxed">
          <p>
            Cadence is a working artifact built ahead of applying to <strong className="text-text">R114096</strong>{" "}
            (Project Manager, Fraud &amp; Identity Professional Services, LexisNexis Risk Solutions, London Wall) —
            not a submitted feature request, and not a claim about LexisNexis&apos; internal systems.
          </p>
          <p>
            Public pre-application research found two things worth building around. First, a real published rate
            card: LexisNexis Risk Solutions&apos; UK G-Cloud 14 listing (3 May 2024) prices Professional Services,
            Project Management, and UAT support at £1,650/day, training at £825/day, and journey setup fees at
            £825 / £2,750 / £6,050 / £4,070 by tier. Every commercial number in this build traces back to that
            document. Second, no PSA: there is no credible public evidence that the London Wall team runs a named
            professional-services-automation product. Something has to hold rate cards, sold days, and utilisation
            targets — the requisition&apos;s own language suggests a person currently reconciles that by hand.
          </p>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wide text-text-faint mb-2">Evidence tiers</h2>
            <ul className="flex flex-col gap-2">
              <li className="flex gap-2">
                <span className="h-1.5 w-1.5 rounded-full mt-1.5 shrink-0" style={{ background: "var(--ok)" }} />
                <span>
                  <strong className="text-text">Connected</strong> — live data, read from the real system via API.
                  Jira and Salesforce are both wired this way; nothing here is fabricated.
                </span>
              </li>
              <li className="flex gap-2">
                <span className="h-1.5 w-1.5 rounded-full mt-1.5 shrink-0" style={{ background: "var(--warn-text)" }} />
                <span>
                  <strong className="text-text">Simulated</strong> — schema-accurate, deliberately not live. Tempo
                  requires a paid marketplace trial; the commercial ledger has no evidenced vendor to connect to.
                  Neither is hidden as if it were live.
                </span>
              </li>
            </ul>
          </div>

          <p>
            The Intervention Queue scores each engagement from named, inspectable rules — dependency age, timesheet
            approval status, sold-scope burn, stage duration, start-date drift, forecast margin, capacity conflicts
            — rather than a single opaque model output. Click any score or fact throughout the product to see the
            exact source records that produced it, deliberately, because a hiring team evaluating AI judgment
            should be able to see exactly what a number is made of, not just trust that it&apos;s right. An AI
            layer sits above this to narrate a status note when built; it never sets the score.
          </p>

          <p className="text-xs text-text-faint pt-3 border-t border-border">
            The 18 engagements, 9 consultants, and their history are fictional — modeled on the sector archetypes
            LexisNexis&apos; own published case studies describe, without using any real reference-customer name.
            Jira and Salesforce records were created by a provisioning script against real developer accounts, then
            read back live the same way an ongoing sync would.
          </p>
        </div>
      </div>
    </>
  );
}
