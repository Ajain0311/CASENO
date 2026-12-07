import type {
  AccountStatus,
  CoinIssuanceRecordDto,
  CoinLedgerEntryDto,
  CoinReconciliationIssueDto,
  CoinReconciliationRunDto,
  CoinTransactionDetailDto,
  CoinTransactionDto,
  CoinWalletAccountType,
  CoinWalletDto,
  RoleName,
} from '@caseno/shared';
import { computeEffectivePlayerStatus } from '../../utils/account-helpers.js';

export function toCoinWalletDto(row: {
  id: string;
  ownerUserId: string | null;
  accountType: CoinWalletAccountType;
  balance: bigint;
  reservedBalance: bigint;
  version: number;
  createdAt: Date;
  updatedAt: Date;
  ownerUser?: {
    username: string;
    displayName: string;
    status: AccountStatus;
    role: { name: RoleName };
    parentLink?: {
      parentUser: { status: AccountStatus };
    } | null;
  } | null;
}): CoinWalletDto {
  const owner = row.ownerUser ?? null;
  const ownerRole = owner?.role.name ?? null;
  const ownerStatus = owner?.status ?? null;
  const effectiveOwnerStatus =
    ownerStatus && ownerRole === 'PLAYER'
      ? computeEffectivePlayerStatus(
          ownerStatus,
          owner?.parentLink?.parentUser.status,
        )
      : ownerStatus;
  const available = row.balance - row.reservedBalance;
  const availableBalance = available >= 0n ? available : 0n;

  return {
    id: row.id,
    ownerUserId: row.ownerUserId,
    ownerUsername: owner?.username ?? null,
    ownerDisplayName: owner?.displayName ?? null,
    ownerRole,
    ownerStatus,
    effectiveOwnerStatus,
    accountType: row.accountType,
    balance: row.balance.toString(10),
    reservedBalance: row.reservedBalance.toString(10),
    availableBalance: availableBalance.toString(10),
    version: row.version,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function toCoinTransactionDto(row: {
  id: string;
  referenceCode: string;
  transactionType: CoinTransactionDto['transactionType'];
  status: CoinTransactionDto['status'];
  amount: bigint;
  actorUserId: string;
  actorUser?: { username: string } | null;
  sourceWalletId: string;
  sourceWallet: {
    accountType: CoinWalletAccountType;
    ownerUser?: { username: string } | null;
  };
  destinationWalletId: string;
  destinationWallet: {
    accountType: CoinWalletAccountType;
    ownerUser?: { username: string } | null;
  };
  relatedTransactionId: string | null;
  configVersion: number;
  remarks: string | null;
  requestId: string | null;
  createdAt: Date;
  completedAt: Date | null;
}, idempotentReplay = false): CoinTransactionDto {
  return {
    id: row.id,
    referenceCode: row.referenceCode,
    transactionType: row.transactionType,
    status: row.status,
    amount: row.amount.toString(10),
    actorUserId: row.actorUserId,
    actorUsername: row.actorUser?.username ?? null,
    sourceWalletId: row.sourceWalletId,
    sourceAccountType: row.sourceWallet.accountType,
    sourceOwnerUsername: row.sourceWallet.ownerUser?.username ?? null,
    destinationWalletId: row.destinationWalletId,
    destinationAccountType: row.destinationWallet.accountType,
    destinationOwnerUsername: row.destinationWallet.ownerUser?.username ?? null,
    relatedTransactionId: row.relatedTransactionId,
    configVersion: row.configVersion,
    remarks: row.remarks,
    requestId: row.requestId,
    ...(idempotentReplay ? { idempotentReplay: true } : {}),
    createdAt: row.createdAt.toISOString(),
    completedAt: row.completedAt ? row.completedAt.toISOString() : null,
  };
}

export function toCoinLedgerEntryDto(row: {
  id: string;
  transactionId: string;
  walletId: string;
  direction: CoinLedgerEntryDto['direction'];
  amount: bigint;
  balanceAfter: bigint;
  prevEntryHash: string | null;
  entryHash: string;
  createdAt: Date;
  wallet: {
    accountType: CoinWalletAccountType;
    ownerUser?: { username: string } | null;
  };
}): CoinLedgerEntryDto {
  return {
    id: row.id,
    transactionId: row.transactionId,
    walletId: row.walletId,
    walletAccountType: row.wallet.accountType,
    ownerUsername: row.wallet.ownerUser?.username ?? null,
    direction: row.direction,
    amount: row.amount.toString(10),
    balanceAfter: row.balanceAfter.toString(10),
    prevEntryHash: row.prevEntryHash,
    entryHash: row.entryHash,
    createdAt: row.createdAt.toISOString(),
  };
}

export function toCoinTransactionDetailDto(
  txRow: Parameters<typeof toCoinTransactionDto>[0] & {
    ledgerEntries: Array<Parameters<typeof toCoinLedgerEntryDto>[0]>;
  },
  idempotentReplay = false,
): CoinTransactionDetailDto {
  return {
    ...toCoinTransactionDto(txRow, idempotentReplay),
    entries: txRow.ledgerEntries.map(toCoinLedgerEntryDto),
  };
}

export function toCoinIssuanceRecordDto(row: {
  id: string;
  transactionId: string;
  amount: bigint;
  reason: string;
  treasuryBalanceAfter: bigint;
  totalIssuedSupplyAfter: bigint;
  configVersion: number;
  requestId: string | null;
  createdAt: Date;
  actorUser?: { username: string } | null;
  transaction: { referenceCode: string };
}): CoinIssuanceRecordDto {
  return {
    id: row.id,
    transactionId: row.transactionId,
    referenceCode: row.transaction.referenceCode,
    actorUsername: row.actorUser?.username ?? null,
    amount: row.amount.toString(10),
    reason: row.reason,
    treasuryBalanceAfter: row.treasuryBalanceAfter.toString(10),
    totalIssuedSupplyAfter: row.totalIssuedSupplyAfter.toString(10),
    configVersion: row.configVersion,
    requestId: row.requestId,
    createdAt: row.createdAt.toISOString(),
  };
}

export function toCoinReconciliationRunDto(row: {
  id: string;
  status: string;
  walletsChecked: number;
  transactionsChecked: number;
  issuesFound: number;
  totalTreasuryBalance: bigint;
  totalIssuedSupply: bigint;
  totalDistributedBalance: bigint;
  requestId: string | null;
  startedAt: Date;
  completedAt: Date;
  triggeredByUser?: { username: string } | null;
  issues?: Array<{
    id: string;
    issueType: string;
    severity: string;
    walletId: string | null;
    transactionId: string | null;
    expectedValue: string | null;
    actualValue: string | null;
    description: string;
    createdAt: Date;
  }>;
}): CoinReconciliationRunDto {
  const issues: CoinReconciliationIssueDto[] | undefined = row.issues?.map((i) => ({
    id: i.id,
    issueType: i.issueType,
    severity: i.severity,
    walletId: i.walletId,
    transactionId: i.transactionId,
    expectedValue: i.expectedValue,
    actualValue: i.actualValue,
    description: i.description,
    createdAt: i.createdAt.toISOString(),
  }));

  return {
    id: row.id,
    triggeredByUsername: row.triggeredByUser?.username ?? null,
    status: row.status === 'MATCHED' ? 'MATCHED' : 'DISCREPANCY_FOUND',
    walletsChecked: row.walletsChecked,
    transactionsChecked: row.transactionsChecked,
    issuesFound: row.issuesFound,
    totalTreasuryBalance: row.totalTreasuryBalance.toString(10),
    totalIssuedSupply: row.totalIssuedSupply.toString(10),
    totalDistributedBalance: row.totalDistributedBalance.toString(10),
    requestId: row.requestId,
    startedAt: row.startedAt.toISOString(),
    completedAt: row.completedAt.toISOString(),
    ...(issues ? { issues } : {}),
  };
}
