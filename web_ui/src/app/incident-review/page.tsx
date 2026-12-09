'use client';

import Link from 'next/link';
import { Button, EmptyState, PageHeader, TeamPageShell } from '@/components/ui-flow';

export default function IncidentReviewIndex() {
  return (
    <TeamPageShell header={<PageHeader eyebrow="Incident Review" title="Incident Review" />}>
      <EmptyState
        title="Incident reviews are not available yet"
        description="Investigation reports and timelines live with each run."
        action={
          <Link href="/team/agent-runs">
            <Button variant="soft">View investigations</Button>
          </Link>
        }
      />
    </TeamPageShell>
  );
}
