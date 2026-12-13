import {
  Car,
  Crosshair,
  Dices,
  Gamepad2,
  Puzzle,
  Swords,
  Trophy,
  type LucideIcon,
} from 'lucide-react';

const ICONS: Record<string, LucideIcon> = {
  shooting: Crosshair,
  shooter: Crosshair,
  arcade: Gamepad2,
  puzzle: Puzzle,
  racing: Car,
  strategy: Swords,
  sports: Trophy,
  casual: Dices,
};

export function getCategoryIcon(category: string | null | undefined): LucideIcon {
  if (!category) return Gamepad2;
  return ICONS[category.toLowerCase()] ?? Gamepad2;
}
