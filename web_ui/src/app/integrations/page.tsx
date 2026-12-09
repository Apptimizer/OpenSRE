import Link from 'next/link';
import { Button, EmptyState, PageHeader, TeamPageShell } from '@/components/ui-flow';

export default function IntegrationsPage() {
  return (
    <TeamPageShell header={<PageHeader eyebrow="Workspace" title="Integrations" subtitle="Integrations are configured in Tools & MCPs." />}>
      <EmptyState
        title="Integrations moved"
        description="Connect and configure your integrations from the Tools page."
        action={
          <Link href="/team/tools">
            <Button variant="soft">Open Tools</Button>
          </Link>
        }
      />
    </TeamPageShell>
  );
}
