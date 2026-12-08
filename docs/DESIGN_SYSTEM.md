# CASENO Design System (Phases 1–7)

## 1. Centralized Token Architecture
All light and dark theme variables live strictly inside [theme.css](file:///D:/Projects/CASENO/apps/web/src/styles/theme.css) and [index.css](file:///D:/Projects/CASENO/apps/web/src/styles/index.css) with zero scattered hardcoded component colors:
- **Canvas & Surfaces**: `--bg-canvas`, `--bg-surface`, `--bg-surface-muted`, `--bg-elevated`.
- **Player Gaming Surfaces & Accents**: `--player-surface-hero`, `--player-surface-card`, `--player-surface-interactive`, `--player-accent-electric` (`#4f46e5` light / `#818cf8` dark), `--player-accent-electric-hover`, `--accent-player` (`#0f766e` light / `#14b8a6` dark), `--player-border-glow`.
- **Semantic Status**: `--status-success`, `--status-warning`, `--status-danger` (paired with accessible icons/labels so status is never conveyed by color alone).

## 2. Theme Defaults & Accessibility
- **Proposed Default Theme**: `dark` (`APP_CONFIG.defaultTheme` and `general.player_default_theme`), supporting instant toggle between `dark`, `light`, and `system` via `ThemeProvider` + `PlayerPreference`.
- **Motion & Accessibility**:
  - Honors both OS `prefers-reduced-motion: reduce` and Player account `reducedMotion` (`html[data-reduced-motion="true"]`).
  - Uses explicit `aria-label`, `aria-pressed`, `aria-expanded`, keyboard focus rings (`focus-visible:ring-2`), semantic landmarks, accessible Radix `Dialog`s, and minimum 44px mobile touch targets on bottom navigation items.
