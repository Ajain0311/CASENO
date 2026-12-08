import '../config/load-env.js';
import { Writable } from 'node:stream';
import readline from 'node:readline';
import { passwordPolicySchema, usernameSchema } from '@caseno/validation';
import { disconnectPrisma } from '../database/prisma.js';
import { recordAuditLog } from '../modules/audit/audit.service.js';
import {
  assertSingleSuperAdminAbsent,
  ensureRolesAndPermissionsSeeded,
  requireDatabase,
} from '../modules/hierarchy/hierarchy.service.js';
import { hashPassword } from '../security/password.js';

const BOOTSTRAP_ADVISORY_LOCK_KEY = 71029384;

function promptText(question: string): Promise<string> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

function promptMasked(question: string): Promise<string> {
  return new Promise((resolve) => {
    let muted = false;
    const mutableStdout = new Writable({
      write(chunk, encoding, callback) {
        if (!muted) {
          process.stdout.write(chunk, encoding);
        }
        callback();
      },
    });

    const rl = readline.createInterface({
      input: process.stdin,
      output: mutableStdout,
      terminal: true,
    });

    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write('\n');
      resolve(answer);
    });
    muted = true;
  });
}

async function resolveBootstrapInput(): Promise<{
  username: string;
  password: string;
  displayName: string;
}> {
  const envUsername = process.env.BOOTSTRAP_SUPER_ADMIN_USERNAME?.trim();
  const envPassword = process.env.BOOTSTRAP_SUPER_ADMIN_PASSWORD;
  const envDisplayName = process.env.BOOTSTRAP_SUPER_ADMIN_DISPLAY_NAME?.trim();

  if (envUsername && envPassword) {
    return {
      username: envUsername,
      password: envPassword,
      displayName: envDisplayName || envUsername,
    };
  }

  if (!process.stdin.isTTY) {
    throw new Error(
      'Missing BOOTSTRAP_SUPER_ADMIN_USERNAME and BOOTSTRAP_SUPER_ADMIN_PASSWORD in non-interactive environment.',
    );
  }

  const username = envUsername || (await promptText('Primary Super Admin username: '));
  const displayName =
    envDisplayName ||
    (await promptText('Primary Super Admin display name (optional): ')) ||
    username;
  const password = envPassword || (await promptMasked('Primary Super Admin password: '));

  return { username, password, displayName };
}

async function main(): Promise<void> {
  const prisma = requireDatabase();
  const rawInput = await resolveBootstrapInput();

  const parsedUsername = usernameSchema.safeParse(rawInput.username);
  if (!parsedUsername.success) {
    throw new Error(
      `Invalid username: ${parsedUsername.error.issues.map((i) => i.message).join('; ')}`,
    );
  }

  const parsedPassword = passwordPolicySchema.safeParse(rawInput.password);
  if (!parsedPassword.success) {
    throw new Error(
      `Password policy violation: ${parsedPassword.error.issues.map((i) => i.message).join('; ')}`,
    );
  }

  const normalizedUsername = parsedUsername.data.toLowerCase();
  const displayName = rawInput.displayName.slice(0, 120) || normalizedUsername;
  const passwordHash = await hashPassword(parsedPassword.data);

  const createdUser = await prisma.$transaction(
    async (tx) => {
      // Advisory transaction lock guarantees concurrent bootstrap invocations serialize safely
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${BOOTSTRAP_ADVISORY_LOCK_KEY})`;

      await ensureRolesAndPermissionsSeeded(tx);
      await assertSingleSuperAdminAbsent(tx);

      const superAdminRole = await tx.role.findUniqueOrThrow({
        where: { name: 'SUPER_ADMIN' },
      });

      const existingUsername = await tx.user.findUnique({
        where: { username: normalizedUsername },
        select: { id: true },
      });
      if (existingUsername) {
        throw new Error('Username already exists.');
      }

      const user = await tx.user.create({
        data: {
          username: normalizedUsername,
          displayName,
          passwordHash,
          status: 'ACTIVE',
          roleId: superAdminRole.id,
          mustChangePassword: false,
        },
        select: {
          id: true,
          username: true,
          displayName: true,
          createdAt: true,
        },
      });

      await recordAuditLog(tx, {
        actorUserId: user.id,
        action: 'SUPER_ADMIN_BOOTSTRAPPED',
        targetType: 'user',
        targetId: user.id,
        metadata: {
          username: user.username,
        },
      });

      return user;
    },
    { isolationLevel: 'Serializable', timeout: 15_000 },
  );

  console.log(
    JSON.stringify({
      status: 'bootstrapped',
      userId: createdUser.id,
      username: createdUser.username,
      createdAt: createdUser.createdAt.toISOString(),
    }),
  );
}

main()
  .catch((error) => {
    console.error(
      'Super Admin bootstrap failed:',
      error instanceof Error ? error.message : 'Unknown error',
    );
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectPrisma();
  });
