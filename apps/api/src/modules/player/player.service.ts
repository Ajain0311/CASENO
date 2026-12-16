import { ensureDefaultGamesCatalog } from '../gaming/catalog-seed.service.js';
import type { Prisma } from '@prisma/client';
import {
  APP_CONFIG,
  BUSINESS_CONFIG_DEFAULTS,
  getSettingDefinition,
} from '@caseno/config';
import type {
  FreePlayDifficulty,
  GameCategoryDto,
  PaginationMeta,
  PlatformAnnouncementDto,
  PlayerActivityItemDto,
  PlayerGameAvailabilityState,
  PlayerGameCardDto,
  PlayerGameDetailDto,
  PlayerHomeDto,
  PlayerPreferenceDto,
  PlayerProfileDto,
  PlayerSupportDto,
} from '@caseno/shared';
import type {
  ListPlayerActivityQuery,
  ListPlayerGamesQuery,
  PaginationQuery,
  UpdateOwnPlayerProfileInput,
} from '@caseno/validation';
import type { AuthContext } from '../../types/express.js';
import {
  computeEffectivePlayerStatus,
  type RequestActorMeta,
} from '../../utils/account-helpers.js';
import {
  ConflictAppError,
  ForbiddenAppError,
  NotFoundAppError,
} from '../../utils/errors.js';
import { recordAuditLog } from '../audit/audit.service.js';
import { getCoinPolicySnapshot } from '../coins/coin-config.service.js';
import { toCoinWalletDto } from '../coins/coin-dto.js';
import { ensureUserWallet } from '../coins/coin-wallet.service.js';
import { requireDatabase } from '../hierarchy/hierarchy.service.js';
import {
  toGameCatalogDto,
  toGameCategoryDto,
  toPlatformAnnouncementDto,
} from '../super-admin/games.service.js';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const WALLET_OWNER_INCLUDE = {
  ownerUser: {
    select: {
      username: true,
      displayName: true,
      status: true,
      role: { select: { name: true } },
      parentLink: { select: { parentUser: { select: { status: true } } } },
    },
  },
} as const;

const PLAYER_SETTING_KEYS = [
  'general.platform_name',
  'general.platform_description',
  'general.branding_notice',
  'general.platform_logo_ref',
  'general.player_default_theme',
  'general.maintenance_mode',
  'general.support_contact',
  'game.lobby_enabled',
  'game.max_session_duration_minutes',
  'game.home_sections',
  'game.instructions_notice',
  'game.transparent_mechanics_notice',
  'notification.admin_announcement',
] as const;

async function readPlayerSettingsMap(prisma: ReturnType<typeof requireDatabase>) {
  const rows = await prisma.systemSetting.findMany({
    where: { key: { in: [...PLAYER_SETTING_KEYS] } },
    select: { key: true, value: true },
  });
  const map = new Map(rows.map((r) => [r.key, r.value]));

  const readString = (key: string, dflt = ''): string => {
    const val = map.get(key);
    if (typeof val === 'string') return val;
    const def = getSettingDefinition(key)?.defaultValue;
    return typeof def === 'string' ? def : dflt;
  };
  const readBool = (key: string, dflt = true): boolean => {
    const val = map.get(key);
    if (typeof val === 'boolean') return val;
    const def = getSettingDefinition(key)?.defaultValue;
    return typeof def === 'boolean' ? def : dflt;
  };
  const readInt = (key: string, dflt = 60): number => {
    const val = map.get(key);
    if (typeof val === 'number' && Number.isInteger(val)) return val;
    const def = getSettingDefinition(key)?.defaultValue;
    return typeof def === 'number' ? Math.trunc(def) : dflt;
  };
  const readObj = (key: string): Record<string, unknown> => {
    const val = map.get(key);
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      return val as Record<string, unknown>;
    }
    const def = getSettingDefinition(key)?.defaultValue;
    return def && typeof def === 'object' && !Array.isArray(def)
      ? (def as Record<string, unknown>)
      : {};
  };

  return { readString, readBool, readInt, readObj };
}

function resolveAvailabilityState(game: {
  isEnabled: boolean;
  isPlayable: boolean;
  maintenanceMode: boolean;
}): PlayerGameAvailabilityState {
  if (!game.isEnabled) return 'DISABLED';
  if (game.maintenanceMode) return 'MAINTENANCE';
  if (game.isPlayable) return 'PLAYABLE';
  return 'COMING_SOON';
}

function toPlayerGameCard(
  row: Parameters<typeof toGameCatalogDto>[0],
  favoriteSet: Set<string>,
  categoryMap: Map<string, GameCategoryDto>,
): PlayerGameCardDto {
  const base = toGameCatalogDto(row);
  const cat = categoryMap.get(row.category.toLowerCase()) ?? null;
  return {
    ...base,
    categoryName: cat?.name ?? row.category,
    isFavorite: favoriteSet.has(row.id),
    availabilityState: resolveAvailabilityState(row),
  };
}

function toPreferenceDto(
  row: {
    themePreference: string;
    language: string;
    reducedMotion: boolean;
  } | null,
  defaultTheme: 'light' | 'dark' | 'system' = 'dark',
): PlayerPreferenceDto {
  const rawTheme = row?.themePreference ?? defaultTheme;
  const themePreference: PlayerPreferenceDto['themePreference'] =
    rawTheme === 'light' || rawTheme === 'dark' || rawTheme === 'system'
      ? rawTheme
      : defaultTheme;
  return {
    themePreference,
    language: 'en',
    reducedMotion: row?.reducedMotion ?? false,
  };
}

async function queryActiveAnnouncements(
  prisma: ReturnType<typeof requireDatabase>,
): Promise<PlatformAnnouncementDto[]> {
  const now = new Date();
  const rows = await prisma.platformAnnouncement.findMany({
    where: {
      isActive: true,
      AND: [
        { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
        { OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
      ],
    },
    orderBy: { createdAt: 'desc' },
    take: 5,
  });
  return rows.map(toPlatformAnnouncementDto);
}

// =============================================================================
// 1. Player Home
// =============================================================================

export async function getPlayerHome(actor: AuthContext): Promise<PlayerHomeDto> {
  if (actor.role !== 'PLAYER') {
    throw new ForbiddenAppError('Player access required.');
  }
  const prisma = requireDatabase();

  const [
    settings,
    coinPolicy,
    userRow,
    existingWallet,
    unreadCount,
    allCategoriesRaw,
    enabledGamesRaw,
    favoritesRaw,
    announcements,
  ] = await Promise.all([
    readPlayerSettingsMap(prisma),
    getCoinPolicySnapshot(prisma),
    prisma.user.findUniqueOrThrow({
      where: { id: actor.userId },
      select: {
        id: true,
        username: true,
        displayName: true,
        playerPreference: true,
      },
    }),
    prisma.coinWallet.findUnique({
      where: { ownerUserId: actor.userId },
      include: WALLET_OWNER_INCLUDE,
    }),
    prisma.notification.count({
      where: { recipientUserId: actor.userId, isRead: false },
    }),
    prisma.gameCategory.findMany({
      orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
    }),
    prisma.gameCatalogItem.findMany({
      where: { isEnabled: true },
      orderBy: [{ displayOrder: 'asc' }, { createdAt: 'desc' }],
    }),
    prisma.playerGameFavorite.findMany({
      where: { playerUserId: actor.userId },
      select: { gameId: true },
    }),
    queryActiveAnnouncements(prisma),
    ensureDefaultGamesCatalog(),
  ]);

  const wallet =
    existingWallet ??
    (await prisma.$transaction(async (tx) => {
      const w = await ensureUserWallet(tx, actor.userId, 'PLAYER');
      return tx.coinWallet.findUniqueOrThrow({
        where: { id: w.id },
        include: WALLET_OWNER_INCLUDE,
      });
    }));

  const categoriesRaw = allCategoriesRaw.filter((c) => c.isEnabled);
  const disabledCategorySlugs = new Set(
    allCategoriesRaw.filter((c) => !c.isEnabled).map((c) => c.slug.toLowerCase()),
  );
  const countByCat = new Map<string, number>();
  // A game is hidden only when its category is explicitly disabled; games whose category
  // has no registered row stay visible.
  const visibleGames = enabledGamesRaw.filter((g) => {
    const slug = g.category.toLowerCase();
    if (disabledCategorySlugs.has(slug)) return false;
    countByCat.set(slug, (countByCat.get(slug) ?? 0) + 1);
    return true;
  });

  const categories = categoriesRaw.map((c) =>
    toGameCategoryDto(c, countByCat.get(c.slug.toLowerCase()) ?? 0),
  );
  const categoryMap = new Map(categories.map((c) => [c.slug.toLowerCase(), c]));
  const favoriteSet = new Set(favoritesRaw.map((f) => f.gameId));

  const cardList = visibleGames.map((g) => toPlayerGameCard(g, favoriteSet, categoryMap));
  const featuredGames = cardList.filter((g) => g.isFeatured).slice(0, 6);
  const newGames = [...cardList]
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .slice(0, 6);
  const favoriteGames = cardList.filter((g) => g.isFavorite).slice(0, 6);

  const defaultThemeRaw = settings.readString('general.player_default_theme', 'dark');
  const defaultTheme: 'light' | 'dark' | 'system' =
    defaultThemeRaw === 'light' || defaultThemeRaw === 'dark' || defaultThemeRaw === 'system'
      ? defaultThemeRaw
      : 'dark';
  const logoRaw = settings.readString('general.platform_logo_ref', '').trim();
  const homeObj = settings.readObj('game.home_sections');
  const bannerStr = settings.readString('notification.admin_announcement', '').trim();

  return {
    branding: {
      platformName: settings.readString('general.platform_name', APP_CONFIG.platformName),
      platformTagline: settings.readString(
        'general.platform_description',
        APP_CONFIG.platformTagline,
      ),
      logoRef: logoRaw || null,
      nonMonetaryNotice: settings.readString(
        'general.branding_notice',
        APP_CONFIG.branding.supportNotice,
      ),
      defaultTheme,
    },
    player: {
      id: userRow.id,
      username: userRow.username,
      displayName: userRow.displayName,
      preferences: toPreferenceDto(userRow.playerPreference, defaultTheme),
    },
    wallet: toCoinWalletDto(wallet),
    coinSymbol: coinPolicy.coinSymbol,
    coinDisplayName: coinPolicy.coinDisplayName,
    unreadNotificationCount: unreadCount,
    lobbyEnabled: settings.readBool(
      'game.lobby_enabled',
      BUSINESS_CONFIG_DEFAULTS.gameAvailability.lobbyEnabled,
    ),
    maintenanceMode: settings.readBool('general.maintenance_mode', false),
    homeSections: {
      showFeatured: homeObj.showFeatured !== false,
      showCategories: homeObj.showCategories !== false,
      showNewGames: homeObj.showNewGames !== false,
      showFavorites: homeObj.showFavorites !== false,
      showRecentlyPlayed: homeObj.showRecentlyPlayed !== false,
      showAnnouncements: homeObj.showAnnouncements !== false,
    },
    announcements,
    bannerAnnouncement: bannerStr || null,
    categories,
    featuredGames,
    newGames,
    favoriteGames,
    allGamesCount: cardList.length,
  };
}

// =============================================================================
// 2. Game Lobby, Categories, Detail & Favorites
// =============================================================================

export async function listPlayerGameCategories(): Promise<GameCategoryDto[]> {
  const prisma = requireDatabase();
  const [cats, enabledGames] = await Promise.all([
    prisma.gameCategory.findMany({
      where: { isEnabled: true },
      orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
    }),
    prisma.gameCatalogItem.findMany({
      where: { isEnabled: true },
      select: { category: true },
    }),
  ]);

  const counts = new Map<string, number>();
  for (const g of enabledGames) {
    const key = g.category.toLowerCase();
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  return cats.map((c) => toGameCategoryDto(c, counts.get(c.slug.toLowerCase()) ?? 0));
}

export async function listPlayerGames(
  actor: AuthContext,
  query: ListPlayerGamesQuery,
): Promise<{ items: PlayerGameCardDto[]; pagination: PaginationMeta }> {
  if (actor.role !== 'PLAYER') {
    throw new ForbiddenAppError('Player access required.');
  }
  const prisma = requireDatabase();
  await ensureDefaultGamesCatalog();

  const [enabledCategories, disabledCategories, favorites] = await Promise.all([
    prisma.gameCategory.findMany({
      where: { isEnabled: true },
      orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
    }),
    prisma.gameCategory.findMany({
      where: { isEnabled: false },
      select: { slug: true },
    }),
    prisma.playerGameFavorite.findMany({
      where: { playerUserId: actor.userId },
      select: { gameId: true },
    }),
  ]);

  const disabledSlugs = disabledCategories.map((c) => c.slug);
  const categoryMap = new Map(
    enabledCategories.map((c) => [c.slug.toLowerCase(), toGameCategoryDto(c)]),
  );
  const favoriteSet = new Set(favorites.map((f) => f.gameId));

  const andClauses: Prisma.GameCatalogItemWhereInput[] = [{ isEnabled: true }];
  if (disabledSlugs.length > 0) {
    andClauses.push({ category: { notIn: disabledSlugs } });
  }
  if (query.category) {
    andClauses.push({ category: { equals: query.category, mode: 'insensitive' } });
  }
  if (query.search) {
    andClauses.push({
      OR: [
        { name: { contains: query.search, mode: 'insensitive' } },
        { description: { contains: query.search, mode: 'insensitive' } },
      ],
    });
  }
  if (query.featuredOnly) {
    andClauses.push({ isFeatured: true });
  }
  if (query.availability === 'playable') {
    andClauses.push({ isPlayable: true, maintenanceMode: false });
  } else if (query.availability === 'coming_soon') {
    andClauses.push({ isPlayable: false, maintenanceMode: false });
  } else if (query.availability === 'maintenance') {
    andClauses.push({ maintenanceMode: true });
  }

  const orderBy: Prisma.GameCatalogItemOrderByWithRelationInput[] =
    query.sortBy === 'name'
      ? [{ name: 'asc' }]
      : query.sortBy === 'newest'
        ? [{ createdAt: 'desc' }]
        : [{ displayOrder: 'asc' }, { createdAt: 'asc' }];

  const skip = (query.page - 1) * query.pageSize;

  if (!query.difficulty) {
    const [totalItems, pagedRows] = await Promise.all([
      prisma.gameCatalogItem.count({ where: { AND: andClauses } }),
      prisma.gameCatalogItem.findMany({
        where: { AND: andClauses },
        orderBy,
        skip,
        take: query.pageSize,
      }),
    ]);

    return {
      items: pagedRows.map((r) => toPlayerGameCard(r, favoriteSet, categoryMap)),
      pagination: {
        page: query.page,
        pageSize: query.pageSize,
        totalItems,
        totalPages: Math.max(1, Math.ceil(totalItems / query.pageSize)),
      },
    };
  }

  const rows = await prisma.gameCatalogItem.findMany({
    where: { AND: andClauses },
    orderBy,
  });

  // Difficulty filter evaluated cleanly on normalized supportedDifficulties JSON array
  const filteredByDifficulty = rows.filter(
    (r) =>
      Array.isArray(r.supportedDifficulties) &&
      r.supportedDifficulties.includes(query.difficulty as FreePlayDifficulty),
  );

  const totalItems = filteredByDifficulty.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / query.pageSize));
  const paged = filteredByDifficulty.slice(skip, skip + query.pageSize);

  return {
    items: paged.map((r) => toPlayerGameCard(r, favoriteSet, categoryMap)),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      totalItems,
      totalPages,
    },
  };
}

export async function getPlayerGameDetail(
  actor: AuthContext,
  idOrSlug: string,
): Promise<PlayerGameDetailDto> {
  if (actor.role !== 'PLAYER') {
    throw new ForbiddenAppError('Player access required.');
  }
  const prisma = requireDatabase();

  const where: Prisma.GameCatalogItemWhereInput = UUID_REGEX.test(idOrSlug)
    ? { id: idOrSlug, isEnabled: true }
    : { slug: idOrSlug.toLowerCase(), isEnabled: true };

  const game = await prisma.gameCatalogItem.findFirst({ where });
  if (!game) {
    throw new NotFoundAppError('Game not found or currently unavailable.');
  }

  const [categoryRow, favoriteRow, settings] = await Promise.all([
    prisma.gameCategory.findFirst({
      where: { slug: { equals: game.category, mode: 'insensitive' } },
    }),
    prisma.playerGameFavorite.findUnique({
      where: {
        playerUserId_gameId: { playerUserId: actor.userId, gameId: game.id },
      },
      select: { id: true },
    }),
    readPlayerSettingsMap(prisma),
  ]);

  if (categoryRow && !categoryRow.isEnabled) {
    throw new NotFoundAppError('Game category is currently unavailable.');
  }

  const categoryDto = categoryRow ? toGameCategoryDto(categoryRow) : null;
  const catMap = new Map(categoryDto ? [[categoryDto.slug.toLowerCase(), categoryDto]] : []);
  const favSet = new Set(favoriteRow ? [game.id] : []);

  return {
    ...toPlayerGameCard(game, favSet, catMap),
    categoryDetails: categoryDto,
    instructionsNotice: settings.readString(
      'game.instructions_notice',
      'All games are free-play virtual coin experiences with transparent rules.',
    ),
    transparentMechanicsNotice: settings.readString(
      'game.transparent_mechanics_notice',
      'Difficulty settings adjust transparent game mechanics only and never manipulate individual player outcomes.',
    ),
    maxSessionDurationMinutes: settings.readInt(
      'game.max_session_duration_minutes',
      BUSINESS_CONFIG_DEFAULTS.sessionDurationMinutes,
    ),
  };
}

export async function listPlayerFavoriteGames(
  actor: AuthContext,
  query: PaginationQuery,
): Promise<{ items: PlayerGameCardDto[]; pagination: PaginationMeta }> {
  if (actor.role !== 'PLAYER') {
    throw new ForbiddenAppError('Player access required.');
  }
  const prisma = requireDatabase();

  const [categoriesRaw, disabledCategories] = await Promise.all([
    prisma.gameCategory.findMany({ where: { isEnabled: true } }),
    prisma.gameCategory.findMany({
      where: { isEnabled: false },
      select: { slug: true },
    }),
  ]);
  const disabledSlugs = disabledCategories.map((c) => c.slug);
  const categoryMap = new Map(
    categoriesRaw.map((c) => [c.slug.toLowerCase(), toGameCategoryDto(c)]),
  );

  const where: Prisma.PlayerGameFavoriteWhereInput = {
    playerUserId: actor.userId,
    game: {
      isEnabled: true,
      ...(disabledSlugs.length > 0 ? { category: { notIn: disabledSlugs } } : {}),
    },
  };

  const skip = (query.page - 1) * query.pageSize;
  const [totalItems, favRows] = await Promise.all([
    prisma.playerGameFavorite.count({ where }),
    prisma.playerGameFavorite.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: query.pageSize,
      include: { game: true },
    }),
  ]);

  const favSet = new Set(favRows.map((f) => f.gameId));
  const totalPages = Math.max(1, Math.ceil(totalItems / query.pageSize));

  return {
    items: favRows.map((f) => toPlayerGameCard(f.game, favSet, categoryMap)),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      totalItems,
      totalPages,
    },
  };
}

export async function addPlayerFavoriteGame(
  actor: AuthContext,
  gameId: string,
): Promise<{ favorited: true; gameId: string }> {
  if (actor.role !== 'PLAYER') {
    throw new ForbiddenAppError('Player access required.');
  }
  const prisma = requireDatabase();

  const game = await prisma.gameCatalogItem.findFirst({
    where: { id: gameId, isEnabled: true },
    select: { id: true, category: true },
  });
  if (!game) {
    throw new NotFoundAppError('Game not found or disabled.');
  }

  const disabledCat = await prisma.gameCategory.findFirst({
    where: { slug: { equals: game.category, mode: 'insensitive' }, isEnabled: false },
    select: { id: true },
  });
  if (disabledCat) {
    throw new NotFoundAppError('Game category is disabled.');
  }

  await prisma.playerGameFavorite.upsert({
    where: {
      playerUserId_gameId: { playerUserId: actor.userId, gameId },
    },
    update: {},
    create: {
      playerUserId: actor.userId,
      gameId,
    },
  });

  return { favorited: true, gameId };
}

export async function removePlayerFavoriteGame(
  actor: AuthContext,
  gameId: string,
): Promise<{ favorited: false; gameId: string }> {
  if (actor.role !== 'PLAYER') {
    throw new ForbiddenAppError('Player access required.');
  }
  const prisma = requireDatabase();

  await prisma.playerGameFavorite.deleteMany({
    where: {
      playerUserId: actor.userId,
      gameId,
    },
  });

  return { favorited: false, gameId };
}

// =============================================================================
// 3. Player Profile & Preferences
// =============================================================================

export async function getPlayerProfile(actor: AuthContext): Promise<PlayerProfileDto> {
  if (actor.role !== 'PLAYER') {
    throw new ForbiddenAppError('Player access required.');
  }
  const prisma = requireDatabase();

  const [userRow, settings] = await Promise.all([
    prisma.user.findUniqueOrThrow({
      where: { id: actor.userId },
      include: {
        parentLink: {
          select: {
            parentUser: {
              select: {
                id: true,
                username: true,
                displayName: true,
                status: true,
              },
            },
          },
        },
        playerPreference: true,
      },
    }),
    readPlayerSettingsMap(prisma),
  ]);

  const rawDefaultTheme = settings.readString('general.player_default_theme', 'dark');
  const defaultTheme: 'light' | 'dark' | 'system' =
    rawDefaultTheme === 'light' || rawDefaultTheme === 'dark' || rawDefaultTheme === 'system'
      ? rawDefaultTheme
      : 'dark';

  const parent = userRow.parentLink?.parentUser ?? null;

  return {
    id: userRow.id,
    username: userRow.username,
    displayName: userRow.displayName,
    email: userRow.email,
    mobileNumber: userRow.mobileNumber,
    status: userRow.status,
    effectiveStatus: computeEffectivePlayerStatus(userRow.status, parent?.status),
    lastLoginAt: userRow.lastLoginAt ? userRow.lastLoginAt.toISOString() : null,
    createdAt: userRow.createdAt.toISOString(),
    parentAdmin: parent
      ? { id: parent.id, username: parent.username, displayName: parent.displayName }
      : null,
    preferences: toPreferenceDto(userRow.playerPreference, defaultTheme),
  };
}

export async function updatePlayerProfile(
  actor: AuthContext,
  input: UpdateOwnPlayerProfileInput,
  meta: RequestActorMeta,
): Promise<PlayerProfileDto> {
  if (actor.role !== 'PLAYER') {
    throw new ForbiddenAppError('Player access required.');
  }
  const prisma = requireDatabase();

  try {
    await prisma.$transaction(async (tx) => {
      const userData: Prisma.UserUpdateInput = {};
      if (input.displayName !== undefined) {
        userData.displayName = input.displayName.trim();
      }
      if (input.email !== undefined) {
        userData.email = input.email ? input.email.toLowerCase() : null;
      }
      if (input.mobileNumber !== undefined) {
        userData.mobileNumber = input.mobileNumber ?? null;
      }

      if (Object.keys(userData).length > 0) {
        await tx.user.update({
          where: { id: actor.userId },
          data: userData,
        });
      }

      if (
        input.themePreference !== undefined ||
        input.language !== undefined ||
        input.reducedMotion !== undefined
      ) {
        await tx.playerPreference.upsert({
          where: { playerUserId: actor.userId },
          create: {
            playerUserId: actor.userId,
            themePreference: input.themePreference ?? 'dark',
            language: input.language ?? 'en',
            reducedMotion: input.reducedMotion ?? false,
          },
          update: {
            ...(input.themePreference !== undefined
              ? { themePreference: input.themePreference }
              : {}),
            ...(input.language !== undefined ? { language: input.language } : {}),
            ...(input.reducedMotion !== undefined
              ? { reducedMotion: input.reducedMotion }
              : {}),
          },
        });
      }

      await recordAuditLog(tx, {
        actorUserId: actor.userId,
        action: 'PLAYER_OWN_PROFILE_UPDATED',
        targetType: 'user',
        targetId: actor.userId,
        requestId: meta.requestId,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: {
          updatedFields: Object.keys(input),
        },
      });
    });
  } catch (err) {
    if (
      err &&
      typeof err === 'object' &&
      (err as { code?: string }).code === 'P2002'
    ) {
      throw new ConflictAppError(
        'That email address is already registered to another account.',
        'EMAIL_TAKEN',
      );
    }
    throw err;
  }

  return getPlayerProfile(actor);
}

// =============================================================================
// 4. Unified Player Activity, Announcements & Support
// =============================================================================

export async function listPlayerActivity(
  actor: AuthContext,
  query: ListPlayerActivityQuery,
): Promise<{ items: PlayerActivityItemDto[]; pagination: PaginationMeta }> {
  if (actor.role !== 'PLAYER') {
    throw new ForbiddenAppError('Player access required.');
  }
  const prisma = requireDatabase();

  const walletId = await prisma.$transaction(async (tx) => {
    const w = await ensureUserWallet(tx, actor.userId, 'PLAYER');
    return w.id;
  });

  const perSourceLimit = 50;
  const includeSecurity = !query.kind || query.kind === 'SECURITY';
  const includeWallet = !query.kind || query.kind === 'WALLET_TRANSACTION';
  const includeReturns = !query.kind || query.kind === 'COIN_RETURN';
  const includeNotifs = !query.kind || query.kind === 'NOTIFICATION';

  const [auditRows, txRows, returnRows, notifRows] = await Promise.all([
    includeSecurity
      ? prisma.auditLog.findMany({
          where: {
            OR: [
              { actorUserId: actor.userId },
              { targetType: 'user', targetId: actor.userId },
            ],
            action: {
              in: [
                'AUTH_LOGIN_SUCCESS',
                'AUTH_LOGOUT',
                'AUTH_PASSWORD_CHANGED',
                'AUTH_PASSWORD_RESET_COMPLETED',
                'PLAYER_CREATED',
                'PLAYER_OWN_PROFILE_UPDATED',
                'PLAYER_SESSIONS_REVOKED',
              ],
            },
          },
          orderBy: { createdAt: 'desc' },
          take: perSourceLimit,
        })
      : Promise.resolve([]),
    includeWallet
      ? prisma.coinTransaction.findMany({
          where: {
            OR: [{ sourceWalletId: walletId }, { destinationWalletId: walletId }],
          },
          orderBy: { createdAt: 'desc' },
          take: perSourceLimit,
        })
      : Promise.resolve([]),
    includeReturns
      ? prisma.coinReturnRequest.findMany({
          where: { playerUserId: actor.userId },
          orderBy: { submittedAt: 'desc' },
          take: perSourceLimit,
        })
      : Promise.resolve([]),
    includeNotifs
      ? prisma.notification.findMany({
          where: { recipientUserId: actor.userId },
          orderBy: { createdAt: 'desc' },
          take: perSourceLimit,
        })
      : Promise.resolve([]),
  ]);

  const merged: PlayerActivityItemDto[] = [];

  for (const a of auditRows) {
    merged.push({
      id: `audit-${a.id}`,
      kind: 'SECURITY',
      title: a.action.replace(/_/g, ' '),
      description: `Security & account event recorded${a.ipAddress ? ` (IP ${a.ipAddress})` : ''}.`,
      referenceCode: a.requestId,
      amount: null,
      statusLabel: 'Recorded',
      actionUrl: '/sessions',
      createdAt: a.createdAt.toISOString(),
    });
  }

  for (const tx of txRows) {
    const isCredit = tx.destinationWalletId === walletId;
    merged.push({
      id: `tx-${tx.id}`,
      kind: 'WALLET_TRANSACTION',
      title: isCredit ? 'Virtual Coins Credited' : 'Virtual Coins Debited',
      description: tx.remarks ?? tx.transactionType.replace(/_/g, ' '),
      referenceCode: tx.referenceCode,
      amount: `${isCredit ? '+' : '-'}${tx.amount.toString(10)}`,
      statusLabel: tx.status,
      actionUrl: '/player/wallet',
      createdAt: tx.createdAt.toISOString(),
    });
  }

  for (const ret of returnRows) {
    merged.push({
      id: `ret-${ret.id}`,
      kind: 'COIN_RETURN',
      title: `Coin Return ${ret.referenceCode}`,
      description: ret.remarks ?? `Coin return request (${ret.processingMode === 'MANUAL_APPROVAL' ? 'Manual Review' : 'Automatic'})`,
      referenceCode: ret.referenceCode,
      amount: ret.amount.toString(10),
      statusLabel: ret.status,
      actionUrl: `/player/coin-returns/${ret.id}`,
      createdAt: ret.submittedAt.toISOString(),
    });
  }

  for (const n of notifRows) {
    merged.push({
      id: `notif-${n.id}`,
      kind: 'NOTIFICATION',
      title: n.title,
      description: n.message,
      referenceCode: null,
      amount: null,
      statusLabel: n.isRead ? 'Read' : 'Unread',
      actionUrl: n.actionUrl ?? '/player/notifications',
      createdAt: n.createdAt.toISOString(),
    });
  }

  merged.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

  const totalItems = merged.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / query.pageSize));
  const skip = (query.page - 1) * query.pageSize;

  return {
    items: merged.slice(skip, skip + query.pageSize),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      totalItems,
      totalPages,
    },
  };
}

export async function listPlayerAnnouncements(): Promise<{
  bannerAnnouncement: string | null;
  items: PlatformAnnouncementDto[];
}> {
  const prisma = requireDatabase();
  const [items, settings] = await Promise.all([
    queryActiveAnnouncements(prisma),
    readPlayerSettingsMap(prisma),
  ]);
  const banner = settings.readString('notification.admin_announcement', '').trim();
  return {
    bannerAnnouncement: banner || null,
    items,
  };
}

export async function getPlayerSupport(): Promise<PlayerSupportDto> {
  const prisma = requireDatabase();
  const settings = await readPlayerSettingsMap(prisma);

  const supportRaw = settings.readString('general.support_contact', '').trim();
  const isConfigured = supportRaw.length >= 4;

  return {
    isConfigured,
    supportContact: isConfigured ? supportRaw : null,
    platformName: settings.readString('general.platform_name', APP_CONFIG.platformName),
    nonMonetaryNotice: settings.readString(
      'general.branding_notice',
      APP_CONFIG.branding.supportNotice,
    ),
    instructionsNotice: settings.readString(
      'game.instructions_notice',
      'All games are free-play virtual coin experiences with transparent rules.',
    ),
    transparentMechanicsNotice: settings.readString(
      'game.transparent_mechanics_notice',
      'Difficulty settings adjust transparent game mechanics only and never manipulate individual player outcomes.',
    ),
    faqs: [
      {
        question: 'Do virtual coins have real-money value?',
        answer:
          'No. CASENO virtual points are strictly non-purchasable and non-redeemable free-play demonstration units. There are no cash deposits, payouts, or real-money settlements.',
      },
      {
        question: 'How do I receive virtual coins or return unused points?',
        answer:
          'Your assigned parent Administrator allocates points directly to your wallet. To return unused points, open Coin Returns → Request Coin Return and submit a return request back to your verified parent Administrator.',
      },
      {
        question: 'Why are some games marked "Coming Soon"?',
        answer:
          'Game catalog entries prepared by your platform administrator await Phase 8 server-authoritative free-play engines before becoming launchable.',
      },
      {
        question: 'Why did my coin return reserve points from my balance?',
        answer:
          'Under manual approval policy, requested points remain safely reserved until your Administrator approves the transfer or until cancellation/expiration releases them.',
      },
    ],
    coinReturnGuide: [
      'Open Wallet or Coin Returns and check your Available vs Reserved balance.',
      'Select New Coin Return and enter an integer amount within active min/max and daily limits.',
      'Add remarks and an optional photo attachment (when enabled and private storage is configured).',
      'Under Manual Approval, your Administrator reviews the request before settlement; under Automatic mode, settlement completes immediately.',
    ],
    securityGuidance: [
      'Never share your password with anyone, including administrators.',
      'Review Active Sessions regularly and revoke unfamiliar devices immediately.',
      'Change temporary passwords promptly on first sign-in using a strong 12+ character passphrase.',
    ],
  };
}
