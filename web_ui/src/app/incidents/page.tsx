import Link from 'next/link';
import { Button, EmptyState, PageHeader, TeamPageShell } from '@/components/ui-flow';

export default function IncidentsPage() {
  return (
    <TeamPageShell header={<PageHeader eyebrow="Workspace" title="Incidents" subtitle="Incidents now live with each run under Investigations." />}>
      <EmptyState
        title="Incidents are not tracked here yet"
        description="Each investigation records its incident. Open the investigations list to see them."
        action={
          <Link href="/team/agent-runs">
            <Button variant="soft">View investigations</Button>
          </Link>
        }
      />
    </TeamPageShell>
  );
}
