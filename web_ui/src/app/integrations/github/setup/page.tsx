"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Panel, Skeleton, SuccessCheck } from "@/components/ui-flow";

function GitHubSetupContent() {
  const searchParams = useSearchParams();
  const account = searchParams.get("account");
  const action = searchParams.get("action");
  const installationId = searchParams.get("installation_id");

  return (
    <div className="min-h-[calc(100dvh-57px)] flex items-center justify-center bg-background px-4 py-8">
      <Panel className="max-w-md w-full p-8 text-center">
        <div className="mb-6">
          <div className="w-16 h-16 mx-auto bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center">
            <SuccessCheck className="w-10 h-10 text-green-600 dark:text-green-400" />
          </div>
        </div>

        <h1 className="text-2xl font-semibold tracking-[-0.02em] text-slate-700 dark:text-white mb-2">
          GitHub App {action === "install" ? "Installed" : "Updated"}!
        </h1>

        {account && (
          <p className="text-slate-600 dark:text-slate-300 mb-6 break-words">
            Successfully {action === "install" ? "installed on" : "updated for"}{" "}
            <span className="font-semibold text-slate-700 dark:text-white">
              {account}
            </span>
          </p>
        )}

        <div className="bg-emerald-50 dark:bg-emerald-500/10 rounded-xl p-4 mb-6">
          <p className="text-emerald-600 dark:text-emerald-300 text-sm break-words">
            <strong>Next step:</strong> Return to Slack and enter{" "}
            <code className="bg-emerald-100 dark:bg-emerald-500/20 px-1 rounded">
              {account || "your GitHub org name"}
            </code>{" "}
            in the GitHub configuration modal to complete the setup.
          </p>
        </div>

        <div className="text-sm text-slate-500 dark:text-slate-400 break-all">
          <p>Installation ID: {installationId || "N/A"}</p>
        </div>

        <div className="mt-8 pt-6 border-t border-slate-200 dark:border-slate-600">
          <p className="text-xs text-slate-400 dark:text-slate-500">
            You can close this window and return to Slack.
          </p>
        </div>
      </Panel>
    </div>
  );
}

export default function GitHubSetupPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[calc(100dvh-57px)] flex items-center justify-center bg-background px-4 py-8">
          <Skeleton className="h-80 max-w-md w-full rounded-2xl" />
        </div>
      }
    >
      <GitHubSetupContent />
    </Suspense>
  );
}
