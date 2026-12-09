import { redirect } from 'next/navigation';

// Moved: reviews live with each run under Investigations.
export default function IncidentReviewIndex() {
  redirect('/team/agent-runs');
}
