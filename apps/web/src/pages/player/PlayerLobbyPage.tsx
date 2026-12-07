import { ArrowRight, Coins, Gamepad2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { ErrorState, LoadingState } from '@/components/ui/states';
import { useCurrentUser } from '@/hooks/useAuth';
import { usePlayerWalletOverviewQuery } from '@/hooks/useCoins';
import { ApiClientError } from '@/services/api-client';
import { formatCoinAmount } from '@/services/coins.service';

export function PlayerLobbyPage() {
  const { data: authData } = useCurrentUser();
  const walletQuery = usePlayerWalletOverviewQuery();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">
          Welcome, {authData?.user.displayName ?? authData?.user.username}
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Free-play virtual gaming lobby foundation.
        </p>
      </div>

      {walletQuery.isLoading ? (
        <LoadingState message="Loading virtual coin wallet..." />
      ) : walletQuery.isError || !walletQuery.data ? (
        <ErrorState
          title="Wallet Unavailable"
          message={
            walletQuery.error instanceof ApiClientError
              ? walletQuery.error.message
              : 'Unable to load wallet.'
          }
          onRetry={() => void walletQuery.refetch()}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardDescription className="flex items-center gap-1.5">
                <Coins className="h-4 w-4 text-[var(--accent-player)]" />
                Available {walletQuery.data.policy.coinDisplayName}
              </CardDescription>
              <CardTitle className="font-mono text-3xl">
                {formatCoinAmount(walletQuery.data.wallet.balance)}{' '}
                {walletQuery.data.policy.coinSymbol}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-xs text-[var(--text-secondary)]">
                {walletQuery.data.policy.nonMonetaryNotice}
              </p>
              <Button asChild size="sm" variant="outline">
                <Link to="/player/wallet">
                  View Wallet & History
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Gamepad2 className="h-4 w-4 text-[var(--accent-player)]" />
                  Free-Play Games & Returns
                </CardTitle>
                <Badge variant="neutral">Upcoming</Badge>
              </div>
              <CardDescription>
                Scheduled platform phases
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-xs text-[var(--text-secondary)]">
              <p>• Coin return requests & image attachments arrive in Phase 6.</p>
              <p>• Server-authoritative free-play games launch in Phase 8.</p>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
