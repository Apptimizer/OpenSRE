"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { AlertTriangle } from "lucide-react";
import { PageHeader, Panel, Skeleton, SuccessCheck, TeamPageShell } from "@/components/ui-flow";

function GitHubSetupContent() {
  const searchParams = useSearchParams();
  const account = searchParams.get("account");
  const action = searchParams.get("action");
  const installationId = searchParams.get("installation_id");

  return (
    <TeamPageShell
      header={
        <PageHeader
          eyebrow="Integrations"
          title={`GitHub App ${action === "install" ? "installed" : "updated"}`}
          subtitle="You can close this window and return to Slack."
        />
      }
    >
      {installationId ? (
        <Panel className="p-6 max-w-2xl">
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 shrink-0 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center">
              <SuccessCheck className="w-6 h-6 text-green-600 dark:text-green-400" />
            </div>
            <div className="min-w-0">
              {account && (
                <p className="text-slate-600 dark:text-slate-300 break-words">
                  Successfully {action === "install" ? "installed on" : "updated for"}{" "}
                  <span className="font-semibold text-slate-700 dark:text-white">{account}</span>
                </p>
              )}
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400 break-all tabular-nums">
                Installation ID: {installationId}
              </p>
            </div>
          </div>
        </Panel>
      ) : (
        <Panel className="p-6 max-w-2xl !bg-amber-50 dark:!bg-amber-900/20 border border-amber-200 dark:border-amber-500/40">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
            <div className="text-sm text-amber-800 dark:text-amber-200">
              <p className="font-semibold">We could not read the installation ID.</p>
              <p className="mt-1">
                GitHub did not pass an installation_id back to this page, so we cannot confirm the install. Check the
                app on your GitHub organization settings, or reinstall it from Slack.
              </p>
            </div>
          </div>
        </Panel>
      )}

      <Panel className="p-6 max-w-2xl">
        <p className="text-sm text-slate-600 dark:text-slate-300 break-words">
          <strong className="text-slate-700 dark:text-white">Next step:</strong> Return to Slack and enter{" "}
          <code className="bg-emerald-100 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300 px-1 rounded">
            {account || "your GitHub org name"}
          </code>{" "}
          in the GitHub configuration modal to complete the setup.
        </p>
      </Panel>
    </TeamPageShell>
  );
}

export default function GitHubSetupPage() {
  return (
    <Suspense
      fallback={
        <TeamPageShell>
          <Skeleton className="h-32 max-w-2xl w-full rounded-2xl" />
        </TeamPageShell>
      }
    >
      <GitHubSetupContent />
    </Suspense>
  );
}
