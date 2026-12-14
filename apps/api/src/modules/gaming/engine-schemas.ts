import type { z } from 'zod';
import { getRegisteredGameEngine } from '@caseno/shared/gaming';
import {
  buildTickConfigSchema,
  completeTickPayloadSchema,
  perGameCompletionSchemas,
  perGameConfigSchemas,
} from '@caseno/validation';

const tickConfigCache = new Map<string, z.ZodTypeAny>();

/** Strict Zod schema for a game's admin-editable config, or null for unregistered engines. */
export function resolveGameConfigSchema(engineKey: string | null | undefined): z.ZodTypeAny | null {
  if (!engineKey) return null;
  const legacy = Object.hasOwn(perGameConfigSchemas, engineKey) ? perGameConfigSchemas[engineKey] : undefined;
  if (legacy) return legacy;
  const meta = getRegisteredGameEngine(engineKey)?.tickMeta;
  if (!meta) return null;
  let schema = tickConfigCache.get(engineKey);
  if (!schema) {
    schema = buildTickConfigSchema(meta);
    tickConfigCache.set(engineKey, schema);
  }
  return schema;
}

/** Strict Zod schema for a game's completion payload, or null for unregistered engines. */
export function resolveCompletionSchema(engineKey: string | null | undefined): z.ZodTypeAny | null {
  if (!engineKey) return null;
  const legacy = Object.hasOwn(perGameCompletionSchemas, engineKey) ? perGameCompletionSchemas[engineKey] : undefined;
  if (legacy) return legacy;
  return getRegisteredGameEngine(engineKey)?.tickMeta ? completeTickPayloadSchema : null;
}
