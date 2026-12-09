import Link from 'next/link';
import { EmptyState, PageHeader, TeamPageShell } from '@/components/ui-flow';

export default function IncidentReviewDemoRemoved() {
  return (
    <TeamPageShell header={<PageHeader eyebrow="Workspace" title="Incident Review" subtitle="Reviews now live with each run under Investigations." />}>
      <EmptyState
        title="Demo post-mortem removed"
        description="The previous content here was a static demo post-mortem. It has been removed as part of the enterprise refactor. Configure your agents via Team Configuration."
        action={
          <Link href="/team/agents" className="text-sm font-semibold text-emerald-600 dark:text-emerald-300 hover:underline">
            Open Team Configuration
          </Link>
        }
      />
    </TeamPageShell>
  );
}
