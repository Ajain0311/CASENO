import type { Prisma } from '@prisma/client';
import type {
  AdminCoinOverviewDto,
  CoinIssuanceRecordDto,
  CoinTransactionDetailDto,
  CoinTransactionDto,
  CoinWalletDto,
  PaginationMeta,
  PlayerWalletOverviewDto,
  SuperAdminCoinOverviewDto,
} from '@caseno/shared';
import type {
  ListCoinTransactionsQuery,
  ListCoinWalletsQuery,
  PaginationQuery,
} from '@caseno/validation';
import type { AuthContext } from '../../types/express.js';
import { ForbiddenAppError, NotFoundAppError } from '../../utils/errors.js';
import { requireDatabase } from '../hierarchy/hierarchy.service.js';
import {
  getCoinPolicySnapshot,
  toCoinPolicySummaryDto,
} from './coin-config.service.js';
import {
  toCoinIssuanceRecordDto,
  toCoinReconciliationRunDto,
  toCoinTransactionDetailDto,
  toCoinTransactionDto,
  toCoinWalletDto,
} from './coin-dto.js';
import { ensureSystemWallets, ensureUserWallet } from './coin-wallet.service.js';

function getUtcDayStart(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

const WALLET_INCLUDE = {
  ownerUser: {
    select: {
      username: true,
      displayName: true,
      status: true,
      role: { select: { name: true } },
      parentLink: {
        select: {
          parentUser: { select: { status: true } },
        },
      },
    },
  },
} as const;

const TX_SUMMARY_INCLUDE = {
  actorUser: { select: { username: true } },
  sourceWallet: {
    select: {
      accountType: true,
      ownerUser: { select: { username: true } },
    },
  },
  destinationWallet: {
    select: {
      accountType: true,
      ownerUser: { select: { username: true } },
    },
  },
} as const;

export async function getSuperAdminCoinOverview(): Promise<SuperAdminCoinOverviewDto> {
  const prisma = requireDatabase();
  const dayStart = getUtcDayStart();

  await prisma.$transaction(async (tx) => {
    await ensureSystemWallets(tx);
  });

  const [
    policy,
    contraWallet,
    treasuryWallet,
    adminSum,
    playerSum,
    dailyIssuedAgg,
    dailyAllocAgg,
    latestRecon,
    alertsRaw,
  ] = await Promise.all([
    getCoinPolicySnapshot(prisma),
    prisma.coinWallet.findFirst({ where: { accountType: 'ISSUANCE_CONTRA' } }),
    prisma.coinWallet.findFirst({ where: { accountType: 'TREASURY' } }),
    prisma.coinWallet.aggregate({
      where: { accountType: 'ADMIN' },
      _sum: { balance: true },
    }),
    prisma.coinWallet.aggregate({
      where: { accountType: 'PLAYER' },
      _sum: { balance: true },
    }),
    prisma.coinIssuanceRecord.aggregate({
      where: { createdAt: { gte: dayStart } },
      _sum: { amount: true },
    }),
    prisma.coinTransaction.aggregate({
      where: {
        transactionType: 'SUPER_ADMIN_ALLOCATION',
        status: 'COMPLETED',
        createdAt: { gte: dayStart },
      },
      _sum: { amount: true },
    }),
    prisma.coinReconciliationRun.findFirst({
      orderBy: { startedAt: 'desc' },
      include: { triggeredByUser: { select: { username: true } } },
    }),
    prisma.auditLog.findMany({
      where: {
        action: {
          in: [
            'COIN_DISCREPANCY_DETECTED',
            'COIN_DUPLICATE_CONFLICT',
            'COIN_OPERATION_REJECTED',
          ],
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 8,
      select: { id: true, action: true, targetId: true, createdAt: true },
    }),
  ]);

  const totalIssuedSupply =
    contraWallet && contraWallet.balance < 0n ? -contraWallet.balance : 0n;
  const remainingIssuableSupply =
    policy.maxDemonstrationSupply > totalIssuedSupply
      ? policy.maxDemonstrationSupply - totalIssuedSupply
      : 0n;
  const treasuryBalance = treasuryWallet?.balance ?? 0n;
  const distributedToAdmins = adminSum._sum.balance ?? 0n;
  const distributedToPlayers = playerSum._sum.balance ?? 0n;
  const totalCirculatingBalance =
    treasuryBalance + distributedToAdmins + distributedToPlayers;

  return {
    policy: toCoinPolicySummaryDto(policy),
    supply: {
      totalIssuedSupply: totalIssuedSupply.toString(10),
      remainingIssuableSupply: remainingIssuableSupply.toString(10),
      treasuryBalance: treasuryBalance.toString(10),
      distributedToAdmins: distributedToAdmins.toString(10),
      distributedToPlayers: distributedToPlayers.toString(10),
      totalCirculatingBalance: totalCirculatingBalance.toString(10),
      dailyIssuedToday: (dailyIssuedAgg._sum.amount ?? 0n).toString(10),
      dailyAllocatedToday: (dailyAllocAgg._sum.amount ?? 0n).toString(10),
    },
    latestReconciliation: latestRecon
      ? toCoinReconciliationRunDto(latestRecon)
      : null,
    accountingAlerts: alertsRaw.map((a) => ({
      id: a.id,
      action: a.action,
      targetId: a.targetId,
      createdAt: a.createdAt.toISOString(),
    })),
  };
}

export async function listSuperAdminWallets(
  query: ListCoinWalletsQuery,
): Promise<{ items: CoinWalletDto[]; pagination: PaginationMeta }> {
  const prisma = requireDatabase();

  const where: Prisma.CoinWalletWhereInput = {};
  if (query.accountType) {
    where.accountType = query.accountType;
  }
  if (query.search) {
    where.ownerUser = {
      OR: [
        { username: { contains: query.search, mode: 'insensitive' } },
        { displayName: { contains: query.search, mode: 'insensitive' } },
      ],
    };
  }

  const skip = (query.page - 1) * query.pageSize;
  const [totalItems, rows] = await Promise.all([
    prisma.coinWallet.count({ where }),
    prisma.coinWallet.findMany({
      where,
      orderBy: [{ accountType: 'asc' }, { updatedAt: 'desc' }],
      skip,
      take: query.pageSize,
      include: WALLET_INCLUDE,
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(totalItems / query.pageSize));
  return {
    items: rows.map(toCoinWalletDto),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      totalItems,
      totalPages,
    },
  };
}

export async function listCoinIssuances(
  query: PaginationQuery,
): Promise<{ items: CoinIssuanceRecordDto[]; pagination: PaginationMeta }> {
  const prisma = requireDatabase();
  const skip = (query.page - 1) * query.pageSize;

  const [totalItems, rows] = await Promise.all([
    prisma.coinIssuanceRecord.count(),
    prisma.coinIssuanceRecord.findMany({
      orderBy: { createdAt: 'desc' },
      skip,
      take: query.pageSize,
      include: {
        actorUser: { select: { username: true } },
        transaction: { select: { referenceCode: true } },
      },
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(totalItems / query.pageSize));
  return {
    items: rows.map(toCoinIssuanceRecordDto),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      totalItems,
      totalPages,
    },
  };
}

export async function listScopedCoinTransactions(
  actor: AuthContext,
  query: ListCoinTransactionsQuery,
): Promise<{ items: CoinTransactionDto[]; pagination: PaginationMeta }> {
  const prisma = requireDatabase();

  const andClauses: Prisma.CoinTransactionWhereInput[] = [];

  if (actor.role === 'ADMIN') {
    const [adminWallet, ownedLinks] = await Promise.all([
      prisma.coinWallet.findUnique({
        where: { ownerUserId: actor.userId },
        select: { id: true },
      }),
      prisma.userHierarchy.findMany({
        where: { parentUserId: actor.userId, hierarchyDepth: 2 },
        select: { childUser: { select: { coinWallet: { select: { id: true } } } } },
      }),
    ]);

    const scopedWalletIds = [
      ...(adminWallet ? [adminWallet.id] : []),
      ...ownedLinks
        .map((l) => l.childUser.coinWallet?.id)
        .filter((id): id is string => Boolean(id)),
    ];

    if (scopedWalletIds.length === 0) {
      return {
        items: [],
        pagination: {
          page: query.page,
          pageSize: query.pageSize,
          totalItems: 0,
          totalPages: 1,
        },
      };
    }

    // Never leak platform treasury issuance metadata into Admin queries
    andClauses.push({
      OR: [
        { sourceWalletId: { in: scopedWalletIds } },
        { destinationWalletId: { in: scopedWalletIds } },
      ],
      transactionType: { not: 'TREASURY_ISSUANCE' },
    });
  } else if (actor.role === 'PLAYER') {
    const playerWallet = await prisma.coinWallet.findUnique({
      where: { ownerUserId: actor.userId },
      select: { id: true },
    });
    if (!playerWallet) {
      return {
        items: [],
        pagination: {
          page: query.page,
          pageSize: query.pageSize,
          totalItems: 0,
          totalPages: 1,
        },
      };
    }
    andClauses.push({
      OR: [
        { sourceWalletId: playerWallet.id },
        { destinationWalletId: playerWallet.id },
      ],
    });
  }

  if (query.referenceCode) {
    andClauses.push({
      referenceCode: { contains: query.referenceCode, mode: 'insensitive' },
    });
  }
  if (query.transactionType) {
    andClauses.push({ transactionType: query.transactionType });
  }
  if (query.accountUserId) {
    andClauses.push({
      OR: [
        { sourceWallet: { ownerUserId: query.accountUserId } },
        { destinationWallet: { ownerUserId: query.accountUserId } },
      ],
    });
  }
  if (query.dateFrom || query.dateTo) {
    andClauses.push({
      createdAt: {
        ...(query.dateFrom ? { gte: new Date(query.dateFrom) } : {}),
        ...(query.dateTo ? { lte: new Date(query.dateTo) } : {}),
      },
    });
  }

  const where: Prisma.CoinTransactionWhereInput =
    andClauses.length > 0 ? { AND: andClauses } : {};
  const skip = (query.page - 1) * query.pageSize;

  const [totalItems, rows] = await Promise.all([
    prisma.coinTransaction.count({ where }),
    prisma.coinTransaction.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: query.pageSize,
      include: TX_SUMMARY_INCLUDE,
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(totalItems / query.pageSize));
  return {
    items: rows.map((r) => toCoinTransactionDto(r)),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      totalItems,
      totalPages,
    },
  };
}

export async function getScopedCoinTransactionDetail(
  actor: AuthContext,
  transactionId: string,
): Promise<CoinTransactionDetailDto> {
  const prisma = requireDatabase();

  const txRow = await prisma.coinTransaction.findUnique({
    where: { id: transactionId },
    include: {
      ...TX_SUMMARY_INCLUDE,
      sourceWallet: {
        select: {
          ownerUserId: true,
          accountType: true,
          ownerUser: { select: { username: true } },
        },
      },
      destinationWallet: {
        select: {
          ownerUserId: true,
          accountType: true,
          ownerUser: { select: { username: true } },
        },
      },
      ledgerEntries: {
        orderBy: { createdAt: 'asc' },
        include: {
          wallet: {
            select: {
              accountType: true,
              ownerUser: { select: { username: true } },
            },
          },
        },
      },
    },
  });

  if (!txRow) {
    throw new NotFoundAppError('Coin transaction not found.');
  }

  if (actor.role === 'PLAYER') {
    const isParty =
      txRow.sourceWallet.ownerUserId === actor.userId ||
      txRow.destinationWallet.ownerUserId === actor.userId;
    if (!isParty) {
      throw new NotFoundAppError('Coin transaction not found.');
    }
  } else if (actor.role === 'ADMIN') {
    const ownedPlayerIdsRaw = await prisma.userHierarchy.findMany({
      where: { parentUserId: actor.userId, hierarchyDepth: 2 },
      select: { childUserId: true },
    });
    const allowedUserIds = new Set([
      actor.userId,
      ...ownedPlayerIdsRaw.map((r) => r.childUserId),
    ]);

    const srcAllowed =
      txRow.sourceWallet.ownerUserId !== null &&
      allowedUserIds.has(txRow.sourceWallet.ownerUserId);
    const dstAllowed =
      txRow.destinationWallet.ownerUserId !== null &&
      allowedUserIds.has(txRow.destinationWallet.ownerUserId);

    if ((!srcAllowed && !dstAllowed) || txRow.transactionType === 'TREASURY_ISSUANCE') {
      throw new NotFoundAppError('Coin transaction not found.');
    }
  }

  return toCoinTransactionDetailDto(txRow);
}

export async function getAdminCoinOverview(
  actor: AuthContext,
): Promise<AdminCoinOverviewDto> {
  if (actor.role !== 'ADMIN') {
    throw new ForbiddenAppError('Admin access required.');
  }
  const prisma = requireDatabase();
  const dayStart = getUtcDayStart();

  const ownWalletId = await prisma.$transaction(async (tx) => {
    const w = await ensureUserWallet(tx, actor.userId, 'ADMIN');
    return w.id;
  });

  const [policy, ownWallet, dailyAllocAgg, assignedPlayersAgg] = await Promise.all([
    getCoinPolicySnapshot(prisma),
    prisma.coinWallet.findUniqueOrThrow({
      where: { id: ownWalletId },
      include: WALLET_INCLUDE,
    }),
    prisma.coinTransaction.aggregate({
      where: {
        actorUserId: actor.userId,
        transactionType: 'ADMIN_ALLOCATION',
        status: 'COMPLETED',
        createdAt: { gte: dayStart },
      },
      _sum: { amount: true },
    }),
    prisma.coinWallet.aggregate({
      where: {
        accountType: 'PLAYER',
        ownerUser: {
          parentLink: {
            parentUserId: actor.userId,
            hierarchyDepth: 2,
          },
        },
      },
      _sum: { balance: true },
    }),
  ]);

  const dailyAllocated = dailyAllocAgg._sum.amount ?? 0n;
  const dailyRemaining =
    policy.dailyAdminAllocationLimit > dailyAllocated
      ? policy.dailyAdminAllocationLimit - dailyAllocated
      : 0n;

  return {
    policy: {
      coinDisplayName: policy.coinDisplayName,
      coinSymbol: policy.coinSymbol,
      moduleEnabled: policy.moduleEnabled,
      maintenanceMode: policy.maintenanceMode,
      minAllocationAmount: policy.minAllocationAmount.toString(10),
      maxAllocationAmount: policy.maxAllocationAmount.toString(10),
      dailyAdminAllocationLimit: policy.dailyAdminAllocationLimit.toString(10),
    },
    ownWallet: toCoinWalletDto(ownWallet),
    dailyAllocatedToday: dailyAllocated.toString(10),
    dailyRemainingAllocation: dailyRemaining.toString(10),
    assignedPlayersTotalBalance: (assignedPlayersAgg._sum.balance ?? 0n).toString(10),
  };
}

export async function listAdminPlayerWallets(
  actor: AuthContext,
  query: ListCoinWalletsQuery,
): Promise<{ items: CoinWalletDto[]; pagination: PaginationMeta }> {
  if (actor.role !== 'ADMIN') {
    throw new ForbiddenAppError('Admin access required.');
  }
  const prisma = requireDatabase();

  const where: Prisma.CoinWalletWhereInput = {
    accountType: 'PLAYER',
    ownerUser: {
      parentLink: {
        parentUserId: actor.userId,
        hierarchyDepth: 2,
      },
      ...(query.search
        ? {
            OR: [
              { username: { contains: query.search, mode: 'insensitive' } },
              { displayName: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    },
  };

  const skip = (query.page - 1) * query.pageSize;
  const [totalItems, rows] = await Promise.all([
    prisma.coinWallet.count({ where }),
    prisma.coinWallet.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
      skip,
      take: query.pageSize,
      include: WALLET_INCLUDE,
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(totalItems / query.pageSize));
  return {
    items: rows.map(toCoinWalletDto),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      totalItems,
      totalPages,
    },
  };
}

export async function getPlayerWalletOverview(
  actor: AuthContext,
): Promise<PlayerWalletOverviewDto> {
  if (actor.role !== 'PLAYER') {
    throw new ForbiddenAppError('Player access required.');
  }
  const prisma = requireDatabase();

  const walletId = await prisma.$transaction(async (tx) => {
    const w = await ensureUserWallet(tx, actor.userId, 'PLAYER');
    return w.id;
  });

  const [
    policy,
    wallet,
    parentLink,
    walletDisplaySetting,
    receivedAgg,
    returnedAgg,
    recentTxRows,
  ] = await Promise.all([
    getCoinPolicySnapshot(prisma),
    prisma.coinWallet.findUniqueOrThrow({
      where: { id: walletId },
      include: WALLET_INCLUDE,
    }),
    prisma.userHierarchy.findFirst({
      where: { childUserId: actor.userId, hierarchyDepth: 2 },
      select: {
        parentUser: {
          select: {
            id: true,
            username: true,
            displayName: true,
          },
        },
      },
    }),
    prisma.systemSetting.findUnique({
      where: { key: 'game.wallet_display_prefs' },
      select: { value: true },
    }),
    prisma.coinLedgerEntry.aggregate({
      where: { walletId, direction: 'CREDIT' },
      _sum: { amount: true },
    }),
    prisma.coinTransaction.aggregate({
      where: {
        sourceWalletId: walletId,
        transactionType: 'COIN_RETURN',
        status: 'COMPLETED',
      },
      _sum: { amount: true },
    }),
    prisma.coinTransaction.findMany({
      where: {
        OR: [{ sourceWalletId: walletId }, { destinationWalletId: walletId }],
      },
      orderBy: { createdAt: 'desc' },
      take: 6,
      include: TX_SUMMARY_INCLUDE,
    }),
  ]);

  const prefsObj =
    walletDisplaySetting?.value &&
    typeof walletDisplaySetting.value === 'object' &&
    !Array.isArray(walletDisplaySetting.value)
      ? (walletDisplaySetting.value as Record<string, unknown>)
      : {};

  return {
    policy: {
      coinDisplayName: policy.coinDisplayName,
      coinSymbol: policy.coinSymbol,
      nonMonetaryNotice:
        'Virtual coins are non-purchasable, non-redeemable demonstration points for free-play mechanics only.',
      showReservedBreakdown: prefsObj.showReservedBreakdown !== false,
      showDailyReturnQuota: prefsObj.showDailyReturnQuota !== false,
      showReceivedAndReturnedTotals: prefsObj.showReceivedAndReturnedTotals !== false,
    },
    wallet: toCoinWalletDto(wallet),
    summary: {
      totalReceived: (receivedAgg._sum.amount ?? 0n).toString(10),
      totalReturned: (returnedAgg._sum.amount ?? 0n).toString(10),
    },
    recentTransactions: recentTxRows.map((r) => toCoinTransactionDto(r)),
    parentAdmin: parentLink?.parentUser ?? null,
  };
}
