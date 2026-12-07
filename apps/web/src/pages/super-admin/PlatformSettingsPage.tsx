import { useState } from 'react';
import { History, RotateCcw, Save } from 'lucide-react';
import type { BusinessSettingItemDto } from '@caseno/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Select, Textarea } from '@/components/ui/form-controls';
import { Modal } from '@/components/ui/modal';
import { Input } from '@/components/ui/primitives';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import {
  useBusinessSettingsQuery,
  useResetBusinessSettingMutation,
  useSettingHistoryQuery,
  useUpdateBusinessSettingMutation,
} from '@/hooks/useSuperAdmin';
import { ApiClientError } from '@/services/api-client';
import { useAppStore } from '@/stores/useAppStore';

const CATEGORY_TABS = [
  { id: 'general', label: 'General' },
  { id: 'account', label: 'Account' },
  { id: 'virtual_coin', label: 'Virtual Coin' },
  { id: 'return_request', label: 'Return Requests' },
  { id: 'game', label: 'Games' },
  { id: 'notification', label: 'Notifications' },
] as const;

function SettingEditorRow({
  setting,
  onSave,
  onReset,
  onViewHistory,
  busy,
}: {
  setting: BusinessSettingItemDto;
  onSave: (key: string, value: unknown, expectedVersion: number) => Promise<void>;
  onReset: (key: string) => void;
  onViewHistory: (key: string) => void;
  busy: boolean;
}) {
  const [draft, setDraft] = useState<string>(() =>
    setting.valueType === 'json_object'
      ? JSON.stringify(setting.value, null, 2)
      : setting.valueType === 'string_array'
        ? (setting.value as string[]).join(', ')
        : String(setting.value ?? ''),
  );
  const [boolDraft, setBoolDraft] = useState<boolean>(Boolean(setting.value));

  const parseDraftValue = (): unknown => {
    if (setting.valueType === 'boolean') return boolDraft;
    if (setting.valueType === 'number') return Number(draft);
    if (setting.valueType === 'string_array') {
      return draft
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    }
    if (setting.valueType === 'json_object') {
      return JSON.parse(draft);
    }
    return draft;
  };

  return (
    <div className="flex flex-col gap-3 rounded-[var(--radius-md)] border border-[var(--border-subtle)] p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium">{setting.label}</span>
            <Badge variant="neutral">{setting.isPublic ? 'Public' : 'Private'}</Badge>
            {setting.versioned && <Badge variant="neutral">Versioned</Badge>}
            <span className="font-mono text-[11px] text-[var(--text-muted)]">
              {setting.key} • v{setting.version}
            </span>
          </div>
          <p className="text-xs text-[var(--text-secondary)]">{setting.description}</p>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => onViewHistory(setting.key)}
            title="View history"
          >
            <History className="h-3.5 w-3.5" />
            History
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={busy || setting.isDefault}
            onClick={() => onReset(setting.key)}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
        <div className="flex-1">
          {setting.valueType === 'boolean' ? (
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={boolDraft}
                onChange={(e) => setBoolDraft(e.target.checked)}
              />
              <span>{boolDraft ? 'Enabled' : 'Disabled'}</span>
            </label>
          ) : setting.allowedValues && setting.valueType === 'string' ? (
            <Select value={draft} onChange={(e) => setDraft(e.target.value)}>
              {setting.allowedValues.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </Select>
          ) : setting.valueType === 'json_object' ? (
            <Textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              className="font-mono text-xs"
            />
          ) : (
            <Input
              type={setting.valueType === 'number' ? 'number' : 'text'}
              min={setting.min}
              max={setting.max}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
            />
          )}
          {setting.allowedValues && setting.valueType === 'string_array' && (
            <p className="mt-1 text-[11px] text-[var(--text-muted)]">
              Comma-separated allowed values: {setting.allowedValues.join(', ')}
            </p>
          )}
        </div>

        <Button
          size="sm"
          disabled={busy}
          onClick={() => void onSave(setting.key, parseDraftValue(), setting.version)}
        >
          <Save className="h-3.5 w-3.5" />
          Save
        </Button>
      </div>
    </div>
  );
}

export function PlatformSettingsPage() {
  const pushToast = useAppStore((s) => s.pushToast);
  const [activeCategory, setActiveCategory] = useState<string>('general');
  const [resetKey, setResetKey] = useState<string | null>(null);
  const [historyKey, setHistoryKey] = useState<string | null>(null);

  const settingsQuery = useBusinessSettingsQuery();
  const updateMutation = useUpdateBusinessSettingMutation();
  const resetMutation = useResetBusinessSettingMutation();
  const historyQuery = useSettingHistoryQuery(historyKey);

  const handleSave = async (key: string, value: unknown, expectedVersion: number) => {
    try {
      await updateMutation.mutateAsync({
        key,
        input: { value, expectedVersion },
      });
      pushToast({
        title: 'Setting Saved',
        description: `${key} updated and recorded in audit history.`,
        variant: 'success',
      });
    } catch (error) {
      pushToast({
        title: 'Update Failed',
        description:
          error instanceof ApiClientError ? error.message : 'Invalid setting value.',
        variant: 'danger',
      });
    }
  };

  const filteredSettings =
    settingsQuery.data?.filter((s) => s.category === activeCategory) ?? [];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Platform Settings</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Typed, versioned business configuration backed by PostgreSQL. Security-critical
          policies remain enforced and cannot be disabled here.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-[var(--border-subtle)] pb-3">
        {CATEGORY_TABS.map((tab) => (
          <Button
            key={tab.id}
            size="sm"
            variant={activeCategory === tab.id ? 'primary' : 'outline'}
            onClick={() => setActiveCategory(tab.id)}
          >
            {tab.label}
          </Button>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="capitalize">
            {CATEGORY_TABS.find((t) => t.id === activeCategory)?.label} Settings
          </CardTitle>
          <CardDescription>
            Every modification increments the setting version and writes both history and
            audit log records.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {settingsQuery.isLoading ? (
            <LoadingState message="Loading configuration registry..." />
          ) : settingsQuery.isError ? (
            <ErrorState
              title="Settings Unavailable"
              message={
                settingsQuery.error instanceof ApiClientError
                  ? settingsQuery.error.message
                  : 'Database or API unavailable.'
              }
              onRetry={() => void settingsQuery.refetch()}
            />
          ) : filteredSettings.length === 0 ? (
            <EmptyState title="No settings in this category" />
          ) : (
            filteredSettings.map((setting) => (
              <SettingEditorRow
                key={`${setting.key}-${setting.version}`}
                setting={setting}
                onSave={handleSave}
                onReset={(key) => setResetKey(key)}
                onViewHistory={(key) => setHistoryKey(key)}
                busy={updateMutation.isPending || resetMutation.isPending}
              />
            ))
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={resetKey !== null}
        onOpenChange={(open) => {
          if (!open) setResetKey(null);
        }}
        title="Reset Setting to Default"
        description={`Restore "${resetKey ?? ''}" to its documented registry default?`}
        confirmLabel="Reset to Default"
        onConfirm={async () => {
          if (!resetKey) return;
          await resetMutation.mutateAsync(resetKey);
          pushToast({ title: 'Setting restored to default', variant: 'success' });
        }}
      />

      <Modal
        open={historyKey !== null}
        onOpenChange={(open) => {
          if (!open) setHistoryKey(null);
        }}
        title={`Change History: ${historyKey ?? ''}`}
        maxWidthClass="max-w-2xl"
      >
        {historyQuery.isLoading ? (
          <LoadingState message="Loading setting history..." />
        ) : !historyQuery.data || historyQuery.data.length === 0 ? (
          <EmptyState
            title="No changes recorded"
            description="This setting is currently using its default value."
          />
        ) : (
          <div className="space-y-2 text-xs">
            {historyQuery.data.map((item) => (
              <div
                key={item.id}
                className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] p-3"
              >
                <div className="flex items-center justify-between font-medium">
                  <span>
                    v{item.version} • {item.changedByUsername ?? 'System'}
                  </span>
                  <span className="text-[var(--text-muted)]">
                    {new Date(item.createdAt).toLocaleString()}
                  </span>
                </div>
                <div className="mt-1.5 grid gap-2 font-mono sm:grid-cols-2">
                  <div>
                    <span className="text-[var(--text-muted)]">Previous: </span>
                    <span>{JSON.stringify(item.previousValue)}</span>
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)]">New: </span>
                    <span>{JSON.stringify(item.newValue)}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}
