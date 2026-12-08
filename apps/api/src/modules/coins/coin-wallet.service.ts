import type { CoinWalletAccountType, Prisma, RoleType } from '@prisma/client';
import { ValidationAppError } from '../../utils/errors.js';

type TxClient = Prisma.TransactionClient;

export async function ensureSystemWallets(tx: TxClient): Promise<{
  issuanceContraWalletId: string;
  treasuryWalletId: string;
}> {
  const existing = await tx.coinWallet.findMany({
    where: { accountType: { in: ['ISSUANCE_CONTRA', 'TREASURY'] } },
    select: { id: true, accountType: true },
  });

  let contraId = existing.find((w) => w.accountType === 'ISSUANCE_CONTRA')?.id;
  let treasuryId = existing.find((w) => w.accountType === 'TREASURY')?.id;

  if (!contraId) {
    const created = await tx.coinWallet.create({
      data: {
        ownerUserId: null,
        accountType: 'ISSUANCE_CONTRA',
        balance: 0n,
      },
      select: { id: true },
    });
    contraId = created.id;
  }

  if (!treasuryId) {
    const created = await tx.coinWallet.create({
      data: {
        ownerUserId: null,
        accountType: 'TREASURY',
        balance: 0n,
      },
      select: { id: true },
    });
    treasuryId = created.id;
  }

  return {
    issuanceContraWalletId: contraId,
    treasuryWalletId: treasuryId,
  };
}

/**
 * Idempotently provisions a single zero-balance primary virtual point wallet
 * for an ADMIN or PLAYER user. Never creates coins during wallet creation.
 */
export async function ensureUserWallet(
  tx: TxClient,
  userId: string,
  roleName: RoleType,
): Promise<{ id: string }> {
  if (roleName !== 'ADMIN' && roleName !== 'PLAYER') {
    throw new ValidationAppError('Only ADMIN and PLAYER accounts hold personal wallets.');
  }

  const accountType: CoinWalletAccountType = roleName;

  const existing = await tx.coinWallet.findUnique({
    where: { ownerUserId: userId },
    select: { id: true },
  });
  if (existing) {
    return existing;
  }

  return tx.coinWallet.create({
    data: {
      ownerUserId: userId,
      accountType,
      balance: 0n,
    },
    select: { id: true },
  });
}

/**
 * Safely provisions missing zero-balance wallets for ADMIN/PLAYER accounts
 * created during Phases 1–4 before the ledger existed.
 */
export async function backfillMissingUserWallets(tx: TxClient): Promise<number> {
  await ensureSystemWallets(tx);

  const usersWithoutWallets = await tx.user.findMany({
    where: {
      role: { name: { in: ['ADMIN', 'PLAYER'] } },
      coinWallet: { is: null },
    },
    select: {
      id: true,
      role: { select: { name: true } },
    },
  });

  if (usersWithoutWallets.length === 0) {
    return 0;
  }

  const created = await tx.coinWallet.createMany({
    data: usersWithoutWallets.map((user) => ({
      ownerUserId: user.id,
      accountType: user.role.name === 'ADMIN' ? 'ADMIN' : 'PLAYER',
      balance: 0n,
    })),
    skipDuplicates: true,
  });

  return created.count;
}
