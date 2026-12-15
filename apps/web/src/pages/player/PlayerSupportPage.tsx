import { HelpCircle, LifeBuoy, RotateCcw, ShieldCheck } from 'lucide-react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { ErrorState, LoadingState } from '@/components/ui/states';
import { usePlayerSupportQuery } from '@/hooks/usePlayer';
import { ApiClientError } from '@/services/api-client';

export function PlayerSupportPage() {
  const supportQuery = usePlayerSupportQuery();

  if (supportQuery.isLoading) {
    return <LoadingState message="Loading support and platform rules..." />;
  }

  if (supportQuery.isError || !supportQuery.data) {
    return (
      <ErrorState
        title="Help & Support Unavailable"
        message={
          supportQuery.error instanceof ApiClientError
            ? supportQuery.error.message
            : 'Unable to load support details.'
        }
        onRetry={() => void supportQuery.refetch()}
      />
    );
  }

  const data = supportQuery.data;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-[family-name:var(--font-display)] text-xl font-bold tracking-tight sm:text-2xl">
          Help, Rules & Support
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Platform rules, virtual point accounting policies, and security guidance.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <LifeBuoy className="h-4 w-4 text-[var(--player-accent-electric)]" />
            Support Contact
          </CardTitle>
          <CardDescription>
            Non-monetary virtual coin platform support channel
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-xs">
          {data.isConfigured && data.supportContact ? (
            <p className="rounded-[var(--radius-md)] bg-[var(--bg-surface-muted)] p-3 text-sm font-medium text-[var(--text-primary)]">
              {data.supportContact}
            </p>
          ) : (
            <p className="rounded-[var(--radius-md)] border border-dashed border-[var(--border-subtle)] p-3 text-[var(--text-secondary)]">
              No central support contact has been configured yet. Reach out directly to your assigned parent Administrator.
            </p>
          )}
          <p className="font-medium text-[var(--status-warning)]">
            {data.nonMonetaryNotice}
          </p>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <RotateCcw className="h-4 w-4 text-[var(--accent-player)]" />
              Coin Return Instructions
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ol className="list-inside list-decimal space-y-2 text-xs text-[var(--text-secondary)]">
              {data.coinReturnGuide.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="h-4 w-4 text-[var(--status-success)]" />
              Account Security & Privacy
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs text-[var(--text-secondary)]">
            <ul className="list-inside list-disc space-y-1.5">
              {data.securityGuidance.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <p className="border-t border-[var(--border-subtle)] pt-2 text-[11px] text-[var(--text-muted)]">
              Privacy note: CASENO stores strictly required account credentials and audit logs; no payment instruments or monetary banking data are collected or stored.
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <HelpCircle className="h-4 w-4 text-[var(--player-accent-electric)]" />
            Frequently Asked Questions & Fair-Play Terms
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {data.faqs.map((faq) => (
            <div key={faq.question} className="space-y-1">
              <h3 className="text-xs font-semibold text-[var(--text-primary)]">
                {faq.question}
              </h3>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                {faq.answer}
              </p>
            </div>
          ))}
          <div className="rounded-[var(--radius-md)] bg-[var(--bg-surface-muted)] p-3 text-xs text-[var(--text-secondary)]">
            <p className="font-semibold text-[var(--text-primary)]">Free-Play Terms</p>
            <p className="mt-1">{data.instructionsNotice}</p>
            <p className="mt-1">{data.transparentMechanicsNotice}</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
