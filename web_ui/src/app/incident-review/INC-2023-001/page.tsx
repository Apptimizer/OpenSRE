import { redirect } from 'next/navigation';

// Moved: the static demo post-mortem was removed; runs carry their own reports.
export default function IncidentReviewDemoRemoved() {
  redirect('/team/agent-runs');
}
