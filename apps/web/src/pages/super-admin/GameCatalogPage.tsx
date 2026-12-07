import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowDown, ArrowUp, Edit2, Gamepad2, Plus } from 'lucide-react';
import { useForm } from 'react-hook-form';
import type { FreePlayDifficulty, GameCatalogItemDto } from '@caseno/shared';
import {
  createGameCatalogSchema,
  type CreateGameCatalogInput,
} from '@caseno/validation';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Textarea } from '@/components/ui/form-controls';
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
  useCreateGameCatalogMutation,
  useGameCatalogQuery,
  useReorderGamesMutation,
  useToggleGameEnabledMutation,
  useUpdateGameCatalogMutation,
} from '@/hooks/useSuperAdmin';
import { ApiClientError } from '@/services/api-client';
import { useAppStore } from '@/stores/useAppStore';

const ALL_DIFFICULTIES: FreePlayDifficulty[] = ['casual', 'standard', 'challenge'];

export function GameCatalogPage() {
  const pushToast = useAppStore((s) => s.pushToast);
  const gamesQuery = useGameCatalogQuery();
  const createMutation = useCreateGameCatalogMutation();
  const updateMutation = useUpdateGameCatalogMutation();
  const toggleMutation = useToggleGameEnabledMutation();
  const reorderMutation = useReorderGamesMutation();

  const [createOpen, setCreateOpen] = useState(false);
  const [editingGame, setEditingGame] = useState<GameCatalogItemDto | null>(null);
  const [selectedDifficulties, setSelectedDifficulties] = useState<FreePlayDifficulty[]>([
    'casual',
    'standard',
  ]);
  const [editName, setEditName] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editMaintenance, setEditMaintenance] = useState(false);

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
          <h1 className="text-xl font-semibold tracking-tight">Game Catalog Foundation</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Configure catalog metadata, transparent difficulty levels, and display order.
            Game engines launch in Phase 8 (all entries remain non-playable until then).
          </p>
        </div>
        <Button
          size="sm"
          onClick={() => {
            setSelectedDifficulties(['casual', 'standard']);
            setCreateOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          Add Game Entry
        </Button>
      </div>

      <Card>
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
                        <Badge variant="warning">Engine: Phase 8</Badge>
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-xs">v{game.configVersion}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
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
      </Card>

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

          <label className="flex cursor-pointer items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={editMaintenance}
              onChange={(e) => setEditMaintenance(e.target.checked)}
            />
            Maintenance Mode
          </label>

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
    </div>
  );
}
