import { redirect } from 'next/navigation';

// Moved: integrations are configured in Tools & MCPs.
export default function IntegrationsPage() {
  redirect('/team/tools');
}
