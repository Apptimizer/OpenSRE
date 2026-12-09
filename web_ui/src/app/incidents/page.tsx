import { redirect } from 'next/navigation';

// Moved: incidents live with each run under Investigations.
export default function IncidentsPage() {
  redirect('/team/agent-runs');
}
