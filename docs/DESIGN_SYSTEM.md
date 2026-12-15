# CASENO Design System (Phase 6A.1)

## 1. Semantic Color Tokens (`apps/web/src/styles/theme.css`)
- **Dark Theme (`.dark`):**
  - Canvas: `#080B14` (`--bg-canvas`)
  - Surface: `#121725` (`--bg-surface`)
  - Elevated: `#1B2235` (`--bg-elevated`)
  - Primary Accent: `#8B5CF6` (`--accent-primary`)
  - Secondary Accent: `#22D3EE` (`--accent-secondary`)
  - Gold: `#FFC857` (`--status-gold`)
  - Success: `#34D399` (`--status-success`)
  - Danger: `#FB7185` (`--status-danger`)
  - Primary Text: `#F8FAFC` (`--text-primary`)
- **Light Theme (`:root`):**
  - Canvas: `#F5F6FA`, Surface: `#FFFFFF`, Elevated: `#EEF1F7`, Primary: `#6D28D9`, Secondary: `#0E7490`, Gold: `#A16207`, Success: `#047857`, Danger: `#BE123C`, Primary Text: `#111827`.

## 2. Typography, Radii & Motion
- **Fonts:** `--font-display` (`Space Grotesk`), `--font-sans` (`Inter`), `--font-mono` (`JetBrains Mono`), with `tabular-nums` for balances and scores.
- **Radii:** `--radius-sm: 8px`, `--radius-md: 12px`, `--radius-lg: 16px`, `--radius-xl: 20px`, `--radius-2xl: 24px`.
- **Motion:** `--motion-fast: 120ms`, `--motion-base: 220ms`, `--motion-overlay: 280ms`.

## 3. Gaming Components (`apps/web/src/components/gaming/CasenoGamingComponents.tsx`)
- `VirtualCoinIcon`, `CoinBalance`, `CoinAmount`, `GameStatusBadge`, `PlayButton`, `SectionHeader`, `PlayerAvatar`.
- Dev-only preview route: `/dev/design-system` (excluded from production builds via `import.meta.env.DEV`).
