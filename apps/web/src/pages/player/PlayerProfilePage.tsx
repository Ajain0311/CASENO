import { useEffect, useState } from 'react';
import { KeyRound, Laptop, ShieldCheck, UserCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Select } from '@/components/ui/form-controls';
import { Input, Label } from '@/components/ui/primitives';
import { ErrorState, LoadingState } from '@/components/ui/states';
import { AccountStatusBadge } from '@/components/ui/status-badge';
import { AudioSettingsPanel } from '@/components/player/AudioSettingsPanel';
import { GameplayPreferencesCard } from '@/components/player/GameplayPreferencesCard';
import { PlayerAvatar } from '@/components/gaming/CasenoGamingComponents';
import {
  usePlayerProfileQuery,
  useUpdatePlayerProfileMutation,
} from '@/hooks/usePlayer';
import { ApiClientError } from '@/services/api-client';
import { useAppStore } from '@/stores/useAppStore';

export function PlayerProfilePage() {
  const pushToast = useAppStore((s) => s.pushToast);
  const setTheme = useAppStore((s) => s.setTheme);

  const profileQuery = usePlayerProfileQuery();
  const updateMutation = useUpdatePlayerProfileMutation();

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [themePreference, setThemePreference] = useState<'light' | 'dark' | 'system'>('dark');
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const p = profileQuery.data;
    if (!p) return;
    setDisplayName(p.displayName);
    setEmail(p.email ?? '');
    setMobileNumber(p.mobileNumber ?? '');
    setThemePreference(p.preferences.themePreference);
    setReducedMotion(p.preferences.reducedMotion);
  }, [profileQuery.data]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await updateMutation.mutateAsync({
        displayName: displayName.trim(),
        email: email.trim() || null,
        mobileNumber: mobileNumber.trim() || null,
        themePreference,
        language: 'en',
        reducedMotion,
      });
      setTheme(themePreference);
      pushToast({
        title: 'Profile & Preferences Saved',
        description: 'Your display profile and theme preferences have been updated.',
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Update Failed',
        description:
          err instanceof ApiClientError
            ? err.message
            : 'Unable to update your Player profile.',
        variant: 'danger',
      });
    }
  };

  if (profileQuery.isLoading) {
    return <LoadingState message="Loading Player profile..." />;
  }

  if (profileQuery.isError || !profileQuery.data) {
    return (
      <ErrorState
        title="Profile Unavailable"
        message={
          profileQuery.error instanceof ApiClientError
            ? profileQuery.error.message
            : 'Unable to load Player profile.'
        }
        onRetry={() => void profileQuery.refetch()}
      />
    );
  }

  const profile = profileQuery.data;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3.5">
        <PlayerAvatar name={profile?.displayName ?? profile?.username ?? 'Player'} size="lg" />
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-xl font-bold tracking-tight sm:text-2xl">
            {profile?.displayName ?? 'Profile & Security'}
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            {profile?.username ? `@${profile.username} • ` : ''}Manage profile details, audio, gameplay, and security settings.
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Personal Details & Preferences</CardTitle>
            <CardDescription>
              Username, hierarchy ownership, role, account status, and wallet balance are system-locked.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="p-username">Username (Locked)</Label>
                  <Input id="p-username" value={profile.username} readOnly disabled />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="p-display-name">Display Name *</Label>
                  <Input
                    id="p-display-name"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    minLength={2}
                    maxLength={120}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="p-email">Optional Email</Label>
                  <Input
                    id="p-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="player@example.com"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="p-mobile">Optional Mobile Number</Label>
                  <Input
                    id="p-mobile"
                    value={mobileNumber}
                    onChange={(e) => setMobileNumber(e.target.value)}
                    placeholder="+1 555 0100"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="p-theme">Theme Preference</Label>
                  <Select
                    id="p-theme"
                    value={themePreference}
                    onChange={(e) =>
                      setThemePreference(e.target.value as 'light' | 'dark' | 'system')
                    }
                  >
                    <option value="dark">Dark (Default)</option>
                    <option value="light">Light</option>
                    <option value="system">System Preference</option>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="p-language">Language</Label>
                  <Input id="p-language" value="English (en)" readOnly disabled />
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-xs text-[var(--text-primary)]">
                <input
                  type="checkbox"
                  checked={reducedMotion}
                  onChange={(e) => setReducedMotion(e.target.checked)}
                  className="h-4 w-4 rounded border-[var(--border-strong)]"
                />
                Reduce UI transitions and motion effects
              </label>

              <div className="flex justify-end pt-2">
                <Button type="submit" disabled={updateMutation.isPending}>
                  {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <UserCheck className="h-4 w-4 text-[var(--accent-player)]" />
                Account Summary
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[var(--text-secondary)]">Account Status</span>
                <AccountStatusBadge status={profile.effectiveStatus} />
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-secondary)]">Parent Admin</span>
                <span className="font-medium">
                  {profile.parentAdmin
                    ? `${profile.parentAdmin.displayName} (@${profile.parentAdmin.username})`
                    : '—'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-secondary)]">Member Since</span>
                <span>{new Date(profile.createdAt).toLocaleDateString()}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-secondary)]">Last Sign-In</span>
                <span>
                  {profile.lastLoginAt
                    ? new Date(profile.lastLoginAt).toLocaleString()
                    : 'Current session'}
                </span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <ShieldCheck className="h-4 w-4 text-[var(--player-accent-electric)]" />
                Account Security
              </CardTitle>
              <CardDescription>
                Manage your password and database-backed active sessions.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              <Button asChild variant="outline" size="sm" className="w-full justify-start">
                <Link to="/change-password">
                  <KeyRound className="h-3.5 w-3.5" />
                  Change Password
                </Link>
              </Button>
              <Button asChild variant="outline" size="sm" className="w-full justify-start">
                <Link to="/sessions">
                  <Laptop className="h-3.5 w-3.5" />
                  Manage Active Sessions
                </Link>
              </Button>
              <Button asChild variant="ghost" size="sm" className="w-full justify-start">
                <Link to="/player/activity?kind=SECURITY">
                  View Recent Login Activity
                </Link>
              </Button>
            </CardContent>
          </Card>

          <AudioSettingsPanel />
          <GameplayPreferencesCard />
        </div>
      </div>
    </div>
  );
}
