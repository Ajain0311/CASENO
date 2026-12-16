import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowDown,
  ArrowUp,
  BarChart3,
  Edit2,
  Gamepad2,
  Megaphone,
  Plus,
  Settings2,
  Sparkles,
  Star,
  Tags,
  Trash2,
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import type { AnnouncementSeverity, FreePlayDifficulty, GameCatalogItemDto } from '@caseno/shared';
import {
  createGameCatalogSchema,
  type CreateGameCatalogInput,
} from '@caseno/validation';
import { Badge } from '@/components/ui/badge';
import {
  isRegisteredGameEngine,
  resolveEffectiveEngineConfig,
  sanitizeOceanHunterConfig,
  type OceanHunterConfig,
} from '@caseno/shared/gaming';
import { TypedGameConfigForm } from '@/components/super-admin/TypedGameConfigForm';
import { GenericGameConfigForm } from '@/components/super-admin/GenericGameConfigForm';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Select, Textarea } from '@/components/ui/form-controls';
import { Modal } from '@/components/ui/modal';
import { Input, Label } from '@/components/ui/primitives';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  useCreateAnnouncementMutation,
  useCreateGameCatalogMutation,
  useCreateGameCategoryMutation,
  useDeleteAnnouncementMutation,
  useGameCatalogQuery,
  useInitializeDefaultGamesMutation,
  useReorderGameCategoriesMutation,
  useReorderGamesMutation,
  useReviewFlaggedGameSessionMutation,
  useSuperAdminAnnouncementsQuery,
  useSuperAdminFlaggedGameSessionsQuery,
  useSuperAdminGameCategoriesQuery,
  useSuperAdminGameConfigurationQuery,
  useSuperAdminGameStatisticsQuery,
  useToggleGameEnabledMutation,
  useUpdateAnnouncementMutation,
  useUpdateGameCatalogMutation,
  useUpdateGameCategoryMutation,
  useUpdateGameConfigurationMutation,
} from '@/hooks/useSuperAdmin';
import { ApiClientError } from '@/services/api-client';
import { useAppStore } from '@/stores/useAppStore';

const ALL_DIFFICULTIES: FreePlayDifficulty[] = ['easy', 'medium', 'hard', 'expert'];

function sanitizeForEngine(
  engineKey: string | null | undefined,
  raw: Record<string, unknown>,
  difficulty: string,
): OceanHunterConfig {
  if (isRegisteredGameEngine(engineKey) && engineKey !== 'ocean-hunter') {
    return resolveEffectiveEngineConfig(engineKey, raw, difficulty) as unknown as OceanHunterConfig;
  }
  return sanitizeOceanHunterConfig(raw, difficulty);
}

export function GameCatalogPage() {
  const pushToast = useAppStore((s) => s.pushToast);
  const gamesQuery = useGameCatalogQuery();
  const createMutation = useCreateGameCatalogMutation();
  const updateMutation = useUpdateGameCatalogMutation();
  const toggleMutation = useToggleGameEnabledMutation();
  const reorderMutation = useReorderGamesMutation();
  const initGamesMutation = useInitializeDefaultGamesMutation();
  const updateConfigMutation = useUpdateGameConfigurationMutation();

  const [statsGameId, setStatsGameId] = useState<string | null>(null);
  const [configGameId, setConfigGameId] = useState<string | null>(null);
  const statsQuery = useSuperAdminGameStatisticsQuery(statsGameId);
  const configQuery = useSuperAdminGameConfigurationQuery(configGameId);
  const [cfgEnabled, setCfgEnabled] = useState(true);
  const [cfgPlayable, setCfgPlayable] = useState(false);
  const [cfgFeatured, setCfgFeatured] = useState(false);
  const [cfgMaintenance, setCfgMaintenance] = useState(false);
  const [cfgAchievements, setCfgAchievements] = useState(true);
  const [cfgDisplayOrder, setCfgDisplayOrder] = useState(1);
  const [cfgMaxSessionMinutes, setCfgMaxSessionMinutes] = useState(30);
  const [cfgInstructions, setCfgInstructions] = useState('');
  const [cfgThumbnailRef, setCfgThumbnailRef] = useState('');
  const [cfgDifficulties, setCfgDifficulties] = useState<FreePlayDifficulty[]>([
    'easy',
    'medium',
    'hard',
    'expert',
  ]);
  const [cfgEngineKey, setCfgEngineKey] = useState<string | null>(null);
  const [cfgTypedConfig, setCfgTypedConfig] = useState<OceanHunterConfig>(() =>
    sanitizeOceanHunterConfig({}, 'medium'),
  );
  const [cfgReason, setCfgReason] = useState('');

  const [activeTab, setActiveTab] = useState<'games' | 'categories' | 'announcements' | 'flagged'>('games');
  const flaggedQuery = useSuperAdminFlaggedGameSessionsQuery();
  const reviewFlaggedMutation = useReviewFlaggedGameSessionMutation();
  const [createOpen, setCreateOpen] = useState(false);
  const [editingGame, setEditingGame] = useState<GameCatalogItemDto | null>(null);
  const [selectedDifficulties, setSelectedDifficulties] = useState<FreePlayDifficulty[]>([
    'casual',
    'standard',
  ]);
  const [editName, setEditName] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editInstructions, setEditInstructions] = useState('');
  const [editAccessibility, setEditAccessibility] = useState('');
  const [editFeatured, setEditFeatured] = useState(false);
  const [editMaintenance, setEditMaintenance] = useState(false);

  const categoriesQuery = useSuperAdminGameCategoriesQuery();
  const createCatMutation = useCreateGameCategoryMutation();
  const updateCatMutation = useUpdateGameCategoryMutation();
  const reorderCatMutation = useReorderGameCategoriesMutation();
  const [catSlug, setCatSlug] = useState('');
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');

  const announcementsQuery = useSuperAdminAnnouncementsQuery();
  const createAnnMutation = useCreateAnnouncementMutation();
  const updateAnnMutation = useUpdateAnnouncementMutation();
  const deleteAnnMutation = useDeleteAnnouncementMutation();
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annSeverity, setAnnSeverity] = useState<AnnouncementSeverity>('INFO');

  const createForm = useForm<CreateGameCatalogInput>({
    resolver: zodResolver(createGameCatalogSchema),
    defaultValues: {
      name: '',
      slug: '',
      category: 'arcade',
      description: '',
      thumbnailRef: '',
      displayOrder: 0,
      isEnabled: false,
      maintenanceMode: false,
      supportedDifficulties: ['standard'],
      gameConfig: {},
    },
  });

  const handleCreate = async (values: CreateGameCatalogInput) => {
    await createMutation.mutateAsync({
      ...values,
      supportedDifficulties: selectedDifficulties.length
        ? selectedDifficulties
        : ['standard'],
    });
    pushToast({ title: 'Game catalog entry created', variant: 'success' });
    setCreateOpen(false);
    createForm.reset();
  };

  const openEditModal = (game: GameCatalogItemDto) => {
    setEditingGame(game);
    setEditName(game.name);
    setEditCategory(game.category);
    setEditDescription(game.description ?? '');
    setEditInstructions(game.instructions ?? '');
    setEditAccessibility(game.accessibilityInfo ?? '');
    setEditFeatured(game.isFeatured);
    setEditMaintenance(game.maintenanceMode);
    setSelectedDifficulties(game.supportedDifficulties);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingGame) return;
    await updateMutation.mutateAsync({
      gameId: editingGame.id,
      input: {
        name: editName,
        category: editCategory,
        description: editDescription || null,
        instructions: editInstructions || null,
        accessibilityInfo: editAccessibility || null,
        isFeatured: editFeatured,
        maintenanceMode: editMaintenance,
        supportedDifficulties: selectedDifficulties.length
          ? selectedDifficulties
          : ['standard'],
      },
    });
    pushToast({
      title: 'Game catalog updated',
      description: 'Configuration version incremented.',
      variant: 'success',
    });
    setEditingGame(null);
  };

  const openConfigModal = (game: GameCatalogItemDto) => {
    setConfigGameId(game.id);
    setCfgEnabled(game.isEnabled);
    setCfgPlayable(game.isPlayable);
    setCfgFeatured(game.isFeatured);
    setCfgMaintenance(game.maintenanceMode);
    setCfgAchievements(game.achievementsEnabled);
    setCfgDisplayOrder(game.displayOrder);
    setCfgMaxSessionMinutes(30);
    setCfgInstructions(game.instructions ?? '');
    setCfgThumbnailRef(game.thumbnailRef ?? '');
    setCfgDifficulties(
      game.supportedDifficulties.length > 0
        ? game.supportedDifficulties
        : ['easy', 'medium', 'hard', 'expert'],
    );
    setCfgEngineKey(game.engineKey ?? null);
    setCfgTypedConfig(sanitizeForEngine(game.engineKey, game.gameConfig ?? {}, 'medium'));
    setCfgReason('');
  };

  const moveCategory = async (index: number, direction: -1 | 1) => {
    const items = categoriesQuery.data;
    if (!items) return;
    const target = index + direction;
    if (target < 0 || target >= items.length) return;
    const reordered = [...items];
    const [moved] = reordered.splice(index, 1);
    if (!moved) return;
    reordered.splice(target, 0, moved);
    await reorderCatMutation.mutateAsync(reordered.map((c) => c.id));
    pushToast({ title: 'Category order updated', variant: 'success' });
  };

  const moveGame = async (index: number, direction: -1 | 1) => {
    const items = gamesQuery.data;
    if (!items) return;
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= items.length) return;
    const reordered = [...items];
    const [moved] = reordered.splice(index, 1);
    if (!moved) return;
    reordered.splice(targetIndex, 0, moved);
    await reorderMutation.mutateAsync(reordered.map((g) => g.id));
    pushToast({ title: 'Display order updated', variant: 'success' });
  };

  const toggleDifficulty = (diff: FreePlayDifficulty) => {
    setSelectedDifficulties((prev) =>
      prev.includes(diff) ? prev.filter((d) => d !== diff) : [...prev, diff],
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-xl font-bold tracking-tight sm:text-2xl">Game Catalog & Engine Registry</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Manage registered Phase 8 free-play game engines, configuration versions, statistics,
            categories, and announcements. Unregistered entries remain strictly non-playable.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={initGamesMutation.isPending}
            onClick={async () => {
              try {
                const res = await initGamesMutation.mutateAsync();
                pushToast({
                  title: 'Default games synchronized',
                  description: `${res.inserted.length} inserted (${res.inserted.join(', ') || 'none'}), ${res.skippedExisting.length} existing kept.`,
                  variant: 'success',
                });
              } catch (err) {
                pushToast({
                  title: 'Could not add default games',
                  description: err instanceof Error ? err.message : 'Request failed.',
                  variant: 'danger',
                });
              }
            }}
          >
            <Sparkles className="h-4 w-4" />
            Add missing default games
          </Button>
          <Button
            size="sm"
            onClick={() => {
              setSelectedDifficulties(['easy', 'medium', 'hard']);
              setCreateOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Add Game Entry
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-[var(--border-subtle)] pb-2">
        <Button
          size="sm"
          variant={activeTab === 'games' ? 'primary' : 'ghost'}
          onClick={() => setActiveTab('games')}
        >
          <Gamepad2 className="h-3.5 w-3.5" />
          Games Catalog
        </Button>
        <Button
          size="sm"
          variant={activeTab === 'categories' ? 'primary' : 'ghost'}
          onClick={() => setActiveTab('categories')}
        >
          <Tags className="h-3.5 w-3.5" />
          Categories
        </Button>
        <Button
          size="sm"
          variant={activeTab === 'announcements' ? 'primary' : 'ghost'}
          onClick={() => setActiveTab('announcements')}
        >
          <Megaphone className="h-3.5 w-3.5" />
          Player Announcements
        </Button>
        <Button
          size="sm"
          variant={activeTab === 'flagged' ? 'primary' : 'ghost'}
          onClick={() => setActiveTab('flagged')}
        >
          Flagged Sessions ({flaggedQuery.data?.length ?? 0})
        </Button>
      </div>

      {activeTab === 'flagged' && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Flagged &amp; Rejected Game Sessions</CardTitle>
            <CardDescription>
              Sessions flagged by deterministic replay mismatch, impossible fire rates, timing anomalies, or high-accuracy/win-rate thresholds.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {flaggedQuery.isLoading ? (
              <LoadingState message="Loading flagged sessions..." />
            ) : flaggedQuery.isError ? (
              <ErrorState
                message="Unable to load flagged sessions."
                onRetry={() => void flaggedQuery.refetch()}
              />
            ) : !flaggedQuery.data || flaggedQuery.data.length === 0 ? (
              <EmptyState
                title="No flagged sessions"
                description="All recorded game sessions passed deterministic verification without anomalies."
              />
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Ref / Player</TableHead>
                      <TableHead>Game / Status</TableHead>
                      <TableHead>Reported vs Verified</TableHead>
                      <TableHead>Anomaly Signals</TableHead>
                      <TableHead>Notes</TableHead>
                      <TableHead>Review</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {flaggedQuery.data.map((row) => (
                      <TableRow key={row.sessionId}>
                        <TableCell>
                          <p className="font-mono text-xs font-semibold">{row.referenceCode}</p>
                          <p className="text-[11px] text-[var(--text-muted)]">{row.playerUsername}</p>
                        </TableCell>
                        <TableCell>
                          <p className="text-xs font-medium">{row.gameName}</p>
                          <div className="flex flex-wrap gap-1">
                            <Badge variant={row.validationStatus === 'REJECTED' ? 'danger' : 'warning'}>
                              {row.validationStatus}
                            </Badge>
                            {row.settlementStatus && row.settlementStatus !== 'NONE' && (
                              <Badge variant="neutral">{row.settlementStatus}</Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="font-mono text-xs">
                          {row.reportedScore} / {row.validatedScore}
                        </TableCell>
                        <TableCell className="text-[11px] text-[var(--text-secondary)]">
                          <p>Acc: {row.accuracyPct ?? 0}%</p>
                          <p>Shots/min: {row.shotsPerMinute ?? 0}</p>
                          <p>Win rate: {row.playerWinRatePct ?? 0}%</p>
                        </TableCell>
                        <TableCell className="max-w-xs text-[11px] text-[var(--text-muted)]">
                          {row.validationNotes ?? '—'}
                        </TableCell>
                        <TableCell>
                          {row.validationStatus === 'FLAGGED' ? (
                            <div className="flex gap-1.5">
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={reviewFlaggedMutation.isPending}
                                onClick={async () => {
                                  await reviewFlaggedMutation.mutateAsync({
                                    sessionId: row.sessionId,
                                    decision: 'APPROVE',
                                    reason: 'Super Admin approved after anomaly review',
                                  });
                                  pushToast({ title: 'Flagged session approved', variant: 'success' });
                                }}
                              >
                                Approve
                              </Button>
                              <Button
                                size="sm"
                                variant="danger"
                                disabled={reviewFlaggedMutation.isPending}
                                onClick={async () => {
                                  await reviewFlaggedMutation.mutateAsync({
                                    sessionId: row.sessionId,
                                    decision: 'VOID',
                                    reason: 'Super Admin voided after anomaly review',
                                  });
                                  pushToast({ title: 'Flagged session voided & refunded', variant: 'success' });
                                }}
                              >
                                Void
                              </Button>
                            </div>
                          ) : (
                            <span className="text-[11px] text-[var(--text-muted)]">Reviewed</span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {activeTab === 'categories' && (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Add Game Category</CardTitle>
              <CardDescription>
                Categories shown on Player Home and Lobby filters.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await createCatMutation.mutateAsync({
                    slug: catSlug.trim().toLowerCase(),
                    name: catName.trim(),
                    description: catDesc.trim() || null,
                    displayOrder: (categoriesQuery.data?.length ?? 0) + 1,
                    isEnabled: true,
                  });
                  setCatSlug('');
                  setCatName('');
                  setCatDesc('');
                  pushToast({ title: 'Category created', variant: 'success' });
                }}
                className="grid gap-3 sm:grid-cols-4"
              >
                <Input
                  placeholder="slug (e.g. dice)"
                  value={catSlug}
                  onChange={(e) => setCatSlug(e.target.value)}
                  required
                />
                <Input
                  placeholder="Display Name"
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  required
                />
                <Input
                  placeholder="Short description"
                  value={catDesc}
                  onChange={(e) => setCatDesc(e.target.value)}
                />
                <Button type="submit" size="sm" disabled={createCatMutation.isPending}>
                  Add Category
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Configured Categories</CardTitle>
            </CardHeader>
            <CardContent>
              {categoriesQuery.isLoading ? (
                <LoadingState message="Loading categories..." />
              ) : !categoriesQuery.data || categoriesQuery.data.length === 0 ? (
                <EmptyState title="No categories configured" description="Add categories above." />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Order</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead>Slug</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {categoriesQuery.data.map((cat, index) => (
                      <TableRow key={cat.id}>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7"
                              disabled={index === 0 || reorderCatMutation.isPending}
                              onClick={() => void moveCategory(index, -1)}
                              aria-label="Move category up"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7"
                              disabled={
                                index === categoriesQuery.data.length - 1 ||
                                reorderCatMutation.isPending
                              }
                              onClick={() => void moveCategory(index, 1)}
                              aria-label="Move category down"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </TableCell>
                        <TableCell className="font-medium">{cat.name}</TableCell>
                        <TableCell className="font-mono text-xs">{cat.slug}</TableCell>
                        <TableCell>
                          <Badge variant={cat.isEnabled ? 'success' : 'neutral'}>
                            {cat.isEnabled ? 'Enabled' : 'Disabled'}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              void updateCatMutation.mutateAsync({
                                categoryId: cat.id,
                                input: { isEnabled: !cat.isEnabled },
                              })
                            }
                          >
                            {cat.isEnabled ? 'Disable' : 'Enable'}
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === 'announcements' && (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Publish Plain-Text Player Announcement</CardTitle>
              <CardDescription>
                Shown safely in the Player Home announcements section without arbitrary HTML.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await createAnnMutation.mutateAsync({
                    title: annTitle.trim(),
                    body: annBody.trim(),
                    severity: annSeverity,
                    isActive: true,
                  });
                  setAnnTitle('');
                  setAnnBody('');
                  pushToast({ title: 'Announcement created', variant: 'success' });
                }}
                className="space-y-3"
              >
                <div className="grid gap-3 sm:grid-cols-3">
                  <Input
                    placeholder="Announcement title"
                    value={annTitle}
                    onChange={(e) => setAnnTitle(e.target.value)}
                    required
                    className="sm:col-span-2"
                  />
                  <Select
                    aria-label="Severity"
                    value={annSeverity}
                    onChange={(e) => setAnnSeverity(e.target.value as AnnouncementSeverity)}
                  >
                    <option value="INFO">INFO</option>
                    <option value="NOTICE">NOTICE</option>
                    <option value="MAINTENANCE">MAINTENANCE</option>
                  </Select>
                </div>
                <Textarea
                  rows={2}
                  placeholder="Plain-text announcement body..."
                  value={annBody}
                  onChange={(e) => setAnnBody(e.target.value)}
                  required
                />
                <Button type="submit" size="sm" disabled={createAnnMutation.isPending}>
                  Publish Announcement
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Announcements History</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {announcementsQuery.isLoading ? (
                <LoadingState message="Loading announcements..." />
              ) : !announcementsQuery.data || announcementsQuery.data.length === 0 ? (
                <EmptyState title="No announcements" description="Create an announcement above." />
              ) : (
                announcementsQuery.data.map((ann) => (
                  <div
                    key={ann.id}
                    className="flex flex-wrap items-start justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--border-subtle)] p-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Badge variant={ann.isActive ? 'success' : 'neutral'}>
                          {ann.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                        <Badge variant="neutral">{ann.severity}</Badge>
                        <span className="text-xs font-semibold">{ann.title}</span>
                      </div>
                      <p className="text-xs text-[var(--text-secondary)]">{ann.body}</p>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          void updateAnnMutation.mutateAsync({
                            id: ann.id,
                            input: { isActive: !ann.isActive },
                          })
                        }
                      >
                        {ann.isActive ? 'Deactivate' : 'Activate'}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label="Delete announcement"
                        onClick={() => void deleteAnnMutation.mutateAsync(ann.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-[var(--status-danger)]" />
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === 'games' && <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Gamepad2 className="h-4 w-4 text-[var(--accent-primary)]" />
            Catalog Registry
          </CardTitle>
          <CardDescription>
            Versioned catalog configurations ensure active sessions in Phase 8 cannot
            be altered mid-round.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {gamesQuery.isLoading ? (
            <LoadingState message="Loading game catalog..." />
          ) : gamesQuery.isError ? (
            <ErrorState
              title="Game Catalog Unavailable"
              message={
                gamesQuery.error instanceof ApiClientError
                  ? gamesQuery.error.message
                  : 'Database or API unavailable.'
              }
              onRetry={() => void gamesQuery.refetch()}
            />
          ) : !gamesQuery.data || gamesQuery.data.length === 0 ? (
            <EmptyState
              title="No games registered"
              description="Add catalog definitions now to prepare for Phase 8 free-play game engines."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Order</TableHead>
                  <TableHead>Game</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Difficulties</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Version</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {gamesQuery.data.map((game, index) => (
                  <TableRow key={game.id}>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7"
                          disabled={index === 0 || reorderMutation.isPending}
                          onClick={() => void moveGame(index, -1)}
                          aria-label="Move up"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7"
                          disabled={
                            index === gamesQuery.data.length - 1 ||
                            reorderMutation.isPending
                          }
                          onClick={() => void moveGame(index, 1)}
                          aria-label="Move down"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="font-medium">{game.name}</div>
                      <div className="font-mono text-xs text-[var(--text-muted)]">
                        {game.slug}
                      </div>
                    </TableCell>
                    <TableCell className="text-xs capitalize">{game.category}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {game.supportedDifficulties.map((d) => (
                          <Badge key={d} variant="neutral" className="capitalize">
                            {d}
                          </Badge>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        <Badge variant={game.isEnabled ? 'success' : 'neutral'}>
                          {game.isEnabled ? 'Enabled' : 'Disabled'}
                        </Badge>
                        {game.isFeatured && (
                          <Badge variant="success" className="gap-1">
                            <Star className="h-3 w-3" />
                            Featured
                          </Badge>
                        )}
                        {game.engineRegistered ? (
                          <Badge variant={game.isPlayable ? 'success' : 'neutral'}>
                            {game.isPlayable
                              ? `Playable (${game.engineVersion ?? '1.0.0'})`
                              : 'Engine Ready (Paused)'}
                          </Badge>
                        ) : (
                          <Badge variant="warning">Unregistered</Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-xs">v{game.configVersion}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setStatsGameId(game.id)}
                          aria-label={`View statistics for ${game.name}`}
                        >
                          <BarChart3 className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => openConfigModal(game)}
                          aria-label={`Configure engine for ${game.name}`}
                        >
                          <Settings2 className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openEditModal(game)}
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant={game.isEnabled ? 'secondary' : 'primary'}
                          onClick={async () => {
                            await toggleMutation.mutateAsync({
                              gameId: game.id,
                              enabled: !game.isEnabled,
                            });
                            pushToast({
                              title: game.isEnabled ? 'Game disabled' : 'Game enabled',
                              variant: 'success',
                            });
                          }}
                        >
                          {game.isEnabled ? 'Disable' : 'Enable'}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>}

      {/* Create Game Modal */}
      <Modal
        open={createOpen}
        onOpenChange={setCreateOpen}
        title="Add Game Catalog Entry"
        description="Game entries created in Phase 3 remain marked non-playable until Phase 8 implements server-authoritative engines."
      >
        <form
          onSubmit={createForm.handleSubmit(handleCreate)}
          className="space-y-3.5"
          noValidate
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="game-name">Game Name</Label>
              <Input id="game-name" {...createForm.register('name')} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="game-slug">Slug</Label>
              <Input
                id="game-slug"
                placeholder="lucky-dice"
                {...createForm.register('slug')}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="game-category">Category</Label>
              <Input id="game-category" {...createForm.register('category')} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="game-order">Display Order</Label>
              <Input
                id="game-order"
                type="number"
                {...createForm.register('displayOrder', { valueAsNumber: true })}
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label>Supported Free-Play Difficulties</Label>
            <div className="flex flex-wrap gap-2">
              {ALL_DIFFICULTIES.map((diff) => (
                <label
                  key={diff}
                  className="flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--border-subtle)] px-2.5 py-1 text-xs capitalize"
                >
                  <input
                    type="checkbox"
                    checked={selectedDifficulties.includes(diff)}
                    onChange={() => toggleDifficulty(diff)}
                  />
                  {diff}
                </label>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <Label htmlFor="game-desc">Description</Label>
            <Textarea id="game-desc" {...createForm.register('description')} />
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createMutation.isPending}>
              Create Game
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Game Modal */}
      <Modal
        open={editingGame !== null}
        onOpenChange={(open) => {
          if (!open) setEditingGame(null);
        }}
        title="Edit Game Configuration"
      >
        <form onSubmit={handleSaveEdit} className="space-y-3.5">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="edit-game-name">Game Name</Label>
              <Input
                id="edit-game-name"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="edit-game-category">Category</Label>
              <Input
                id="edit-game-category"
                value={editCategory}
                onChange={(e) => setEditCategory(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label>Supported Free-Play Difficulties</Label>
            <div className="flex flex-wrap gap-2">
              {ALL_DIFFICULTIES.map((diff) => (
                <label
                  key={diff}
                  className="flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--border-subtle)] px-2.5 py-1 text-xs capitalize"
                >
                  <input
                    type="checkbox"
                    checked={selectedDifficulties.includes(diff)}
                    onChange={() => toggleDifficulty(diff)}
                  />
                  {diff}
                </label>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <Label htmlFor="edit-game-desc">Description</Label>
            <Textarea
              id="edit-game-desc"
              value={editDescription}
              onChange={(e) => setEditDescription(e.target.value)}
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="edit-game-inst">Player Instructions</Label>
            <Textarea
              id="edit-game-inst"
              rows={2}
              value={editInstructions}
              onChange={(e) => setEditInstructions(e.target.value)}
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="edit-game-a11y">Accessibility Information</Label>
            <Input
              id="edit-game-a11y"
              value={editAccessibility}
              onChange={(e) => setEditAccessibility(e.target.value)}
            />
          </div>

          <div className="flex flex-wrap gap-4">
            <label className="flex cursor-pointer items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={editFeatured}
                onChange={(e) => setEditFeatured(e.target.checked)}
              />
              Featured on Player Home
            </label>

            <label className="flex cursor-pointer items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={editMaintenance}
                onChange={(e) => setEditMaintenance(e.target.checked)}
              />
              Maintenance Mode
            </label>
          </div>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditingGame(null)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={updateMutation.isPending}>
              Save Changes
            </Button>
          </div>
        </form>
      </Modal>

      {/* Statistics Modal */}
      <Modal
        open={Boolean(statsGameId)}
        onOpenChange={(open) => {
          if (!open) setStatsGameId(null);
        }}
        title={statsQuery.data ? `${statsQuery.data.game.name} — Session Statistics` : 'Game Statistics'}
      >
        {statsQuery.isLoading ? (
          <LoadingState message="Loading backend session statistics..." />
        ) : statsQuery.data ? (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-[var(--radius-md)] bg-[var(--bg-surface-muted)] p-2.5">
                <p className="text-[var(--text-muted)]">Completed</p>
                <p className="font-mono text-base font-bold text-[var(--status-success)]">
                  {statsQuery.data.counts.completedSessions}
                </p>
              </div>
              <div className="rounded-[var(--radius-md)] bg-[var(--bg-surface-muted)] p-2.5">
                <p className="text-[var(--text-muted)]">Abandoned</p>
                <p className="font-mono text-base font-bold text-[var(--status-warning)]">
                  {statsQuery.data.counts.abandonedSessions}
                </p>
              </div>
              <div className="rounded-[var(--radius-md)] bg-[var(--bg-surface-muted)] p-2.5">
                <p className="text-[var(--text-muted)]">Validation Failed</p>
                <p className="font-mono text-base font-bold text-[var(--status-danger)]">
                  {statsQuery.data.counts.validationFailures}
                </p>
              </div>
            </div>
            <div className="space-y-1.5">
              <p className="font-semibold text-[var(--text-primary)]">Recent Sessions</p>
              {statsQuery.data.recentSessions.length === 0 ? (
                <p className="text-[var(--text-muted)]">No sessions recorded yet.</p>
              ) : (
                <div className="max-h-48 space-y-1.5 overflow-y-auto">
                  {statsQuery.data.recentSessions.map((rs) => (
                    <div
                      key={rs.sessionId}
                      className="flex items-center justify-between rounded border border-[var(--border-subtle)] px-2.5 py-1.5"
                    >
                      <span>
                        {rs.playerUsername} • <span className="capitalize">{rs.difficulty}</span>
                      </span>
                      <span className="font-mono">
                        {rs.validatedScore ?? '—'} ({rs.validationStatus})
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Engine Configuration Modal */}
      <Modal
        open={Boolean(configGameId)}
        onOpenChange={(open) => {
          if (!open) setConfigGameId(null);
        }}
        title={
          configQuery.data
            ? `${configQuery.data.game.name} — Versioned Configuration`
            : 'Engine Configuration'
        }
        description="Updates validate strictly against the registered engine Zod schema and increment configVersion."
      >
        {configQuery.isLoading ? (
          <LoadingState message="Loading engine configuration..." />
        ) : configQuery.data ? (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!configGameId) return;
              try {
                await updateConfigMutation.mutateAsync({
                  gameId: configGameId,
                  input: {
                    isEnabled: cfgEnabled,
                    isPlayable: cfgPlayable,
                    isFeatured: cfgFeatured,
                    maintenanceMode: cfgMaintenance,
                    achievementsEnabled: cfgAchievements,
                    displayOrder: cfgDisplayOrder,
                    maxSessionDurationMinutes: cfgMaxSessionMinutes,
                    supportedDifficulties: cfgDifficulties,
                    instructions: cfgInstructions.trim() || null,
                    thumbnailRef: cfgThumbnailRef.trim() || null,
                    gameConfig: cfgTypedConfig as unknown as Record<string, unknown>,
                    ...(cfgReason.trim().length >= 3 ? { changeReason: cfgReason.trim() } : {}),
                  },
                });
                pushToast({
                  title: 'Engine configuration updated',
                  description: 'Immutable configuration version saved and audited.',
                  variant: 'success',
                });
                setConfigGameId(null);
              } catch (err) {
                pushToast({
                  title: 'Configuration error',
                  description:
                    err instanceof Error ? err.message : 'Invalid configuration parameters.',
                  variant: 'danger',
                });
              }
            }}
            className="space-y-3 text-xs"
          >
            <div className="flex flex-wrap gap-2">
              <Badge variant={configQuery.data.engineSpec.registered ? 'success' : 'warning'}>
                {configQuery.data.engineSpec.registered
                  ? `Engine: ${configQuery.data.engineSpec.engineKey} v${configQuery.data.engineSpec.engineVersion}`
                  : 'Unregistered Engine'}
              </Badge>
              {configQuery.data.engineSpec.validationMode && (
                <Badge variant="neutral">{configQuery.data.engineSpec.validationMode}</Badge>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={cfgEnabled}
                  onChange={(e) => setCfgEnabled(e.target.checked)}
                />
                Enabled in Catalog
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  disabled={!configQuery.data.engineSpec.registered}
                  checked={cfgPlayable}
                  onChange={(e) => setCfgPlayable(e.target.checked)}
                />
                Playable Live
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={cfgFeatured}
                  onChange={(e) => setCfgFeatured(e.target.checked)}
                />
                Featured Banner
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={cfgMaintenance}
                  onChange={(e) => setCfgMaintenance(e.target.checked)}
                />
                Maintenance Mode
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={cfgAchievements}
                  onChange={(e) => setCfgAchievements(e.target.checked)}
                />
                Achievements Enabled
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="cfg-display-order">Display Order</Label>
                <Input
                  id="cfg-display-order"
                  type="number"
                  min={0}
                  max={10000}
                  value={cfgDisplayOrder}
                  onChange={(e) => setCfgDisplayOrder(Number(e.target.value) || 0)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="cfg-max-session-min">Max Session (minutes)</Label>
                <Input
                  id="cfg-max-session-min"
                  type="number"
                  min={1}
                  max={240}
                  value={cfgMaxSessionMinutes}
                  onChange={(e) => setCfgMaxSessionMinutes(Number(e.target.value) || 30)}
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label>Supported Difficulty Levels</Label>
              <div className="flex flex-wrap gap-3">
                {(['easy', 'medium', 'hard', 'expert'] as FreePlayDifficulty[]).map((diff) => (
                  <label key={diff} className="flex items-center gap-1.5 capitalize">
                    <input
                      type="checkbox"
                      checked={cfgDifficulties.includes(diff)}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setCfgDifficulties((prev) => [...prev, diff]);
                        } else if (cfgDifficulties.length > 1) {
                          setCfgDifficulties((prev) => prev.filter((d) => d !== diff));
                        }
                      }}
                    />
                    {diff}
                  </label>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="cfg-artwork">Artwork URL / Path</Label>
                <Input
                  id="cfg-artwork"
                  placeholder="/artwork/ocean-hunter-banner.svg"
                  value={cfgThumbnailRef}
                  onChange={(e) => setCfgThumbnailRef(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="cfg-instructions">Player Instructions</Label>
                <Input
                  id="cfg-instructions"
                  placeholder="How to play..."
                  value={cfgInstructions}
                  onChange={(e) => setCfgInstructions(e.target.value)}
                />
              </div>
            </div>

            {configQuery.data.engineSpec.registered && (
              <div className="space-y-1">
                <p className="text-[var(--text-muted)]">Load Difficulty Preset into Form:</p>
                <div className="flex flex-wrap gap-1.5">
                  {Object.entries(configQuery.data.engineSpec.presets).map(([diff, preset]) => (
                    <Button
                      key={diff}
                      type="button"
                      size="sm"
                      variant="outline"
                      className="capitalize"
                      onClick={() =>
                        setCfgTypedConfig(
                          sanitizeForEngine(cfgEngineKey, preset as Record<string, unknown>, diff),
                        )
                      }
                    >
                      {diff}
                    </Button>
                  ))}
                </div>
              </div>
            )}

            {cfgEngineKey && cfgEngineKey !== 'ocean-hunter' ? (
              <GenericGameConfigForm
                value={cfgTypedConfig as unknown as Record<string, unknown>}
                onChange={(next) => setCfgTypedConfig(next as unknown as OceanHunterConfig)}
              />
            ) : (
              <TypedGameConfigForm value={cfgTypedConfig} onChange={setCfgTypedConfig} />
            )}

            <div className="space-y-1">
              <Label htmlFor="cfg-reason">Audit Change Reason</Label>
              <Input
                id="cfg-reason"
                placeholder="Reason for configuration update..."
                value={cfgReason}
                onChange={(e) => setCfgReason(e.target.value)}
              />
            </div>

            {configQuery.data.history.length > 0 && (
              <div className="space-y-1">
                <p className="font-semibold text-[var(--text-primary)]">Version History</p>
                <div className="max-h-28 space-y-1 overflow-y-auto rounded border border-[var(--border-subtle)] p-2">
                  {configQuery.data.history.map((h) => (
                    <div key={h.id} className="flex items-center justify-between text-[11px]">
                      <span>
                        v{h.version} • {h.changedByUsername ?? 'System'}
                      </span>
                      <span className="text-[var(--text-muted)]">
                        {new Date(h.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setConfigGameId(null)}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={
                  !configQuery.data.engineSpec.registered || updateConfigMutation.isPending
                }
              >
                Save Versioned Config
              </Button>
            </div>
          </form>
        ) : null}
      </Modal>
    </div>
  );
}
