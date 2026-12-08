# CASENO Design System (Phases 1–9)

## 1. Centralized Token Architecture
All light and dark theme variables live strictly inside [theme.css](file:///D:/Projects/CASENO/apps/web/src/styles/theme.css) and [index.css](file:///D:/Projects/CASENO/apps/web/src/styles/index.css) with zero scattered hardcoded component colors:
- **Canvas & Surfaces**: `--bg-canvas`, `--bg-surface`, `--bg-surface-muted`, `--bg-elevated`.
- **Typography & Borders**: `--text-primary`, `--text-secondary`, `--text-muted`, `--border-subtle`, `--border-strong`, `--focus-ring`.
- **Role & Brand Accents**: `--accent-primary`, `--accent-primary-hover`, `--accent-primary-foreground`, `--accent-admin`, `--accent-player`, `--accent-info`, `--accent-info-bg`.
- **Player Gaming Surfaces & Accents**: `--player-surface-hero`, `--player-surface-card`, `--player-surface-interactive`, `--player-accent-electric` (`#4f46e5` light / `#818cf8` dark), `--player-accent-electric-hover`, `--player-accent-electric-foreground` (`#ffffff`), `--player-border-glow`.
- **Semantic Status (Light & Dark AA Compliant)**:
  - Success: `--status-success`, `--status-success-fg`, `--status-success-bg`
  - Warning: `--status-warning`, `--status-warning-fg`, `--status-warning-bg`, `--status-warning-border`
  - Danger: `--status-danger`, `--status-danger-fg`, `--status-danger-bg`, `--status-danger-button`, `--status-danger-button-fg`
  - Achievement Gold: `--status-gold` (`#b45309` light / `#fbbf24` dark)
- **Elevation & Motion**: `--shadow-sm`, `--shadow-md`, `--motion-fast` (`150ms`), `--motion-base` (`200ms`).

## 2. Theme Defaults & Flash-Free Switching
- **Default Theme**: `dark` (`APP_CONFIG.defaultTheme` and `general.player_default_theme`), supporting instant toggle between `dark`, `light`, and `system` via `ThemeProvider` + `PlayerPreference`.
- **Zero-Flash Pre-Hydration**: Synchronous script in [`index.html`](file:///D:/Projects/CASENO/apps/web/index.html) reads `localStorage.getItem('caseno-theme')` (defaulting to `dark`) and sets `.dark` on `<html>` before CSS paints, paired with matching `color-scheme: light | dark`.

## 3. Navigation, Touch Targets & Accessibility
- **Portal Separation**:
  - `SuperAdminLayout`: Collapsible sidebar (`bg-surface`), mobile slide-over drawer, breadcrumb header, NotificationBell, theme switcher, sign-out control.
  - `AdminLayout`: Distinct scoped sidebar + drawer + NotificationBell + theme switcher.
  - `PlayerLayout`: Independent top search/navigation bar, footer links, 320px+ mobile 5-tab bottom navigation (`min-h-[44px]` touch targets), category bar, notification badge, theme toggle.
- **Local Privacy-Preserving MFA QR**: [`MfaEnrollPage.tsx`](file:///D:/Projects/CASENO/apps/web/src/pages/MfaEnrollPage.tsx) renders TOTP QR codes strictly client-side via `qrcode` (`toDataURL`) without contacting third-party image endpoints, paired with local `.txt` recovery code export.
- **Motion & Keyboard UX**: Honors OS `prefers-reduced-motion: reduce` and Player `reducedMotion`, provides `#main-content` skip links, `aria-current="page"`, `focus-visible:ring-2` outlines, and `tabular-nums` alignment for numeric ledger metrics.
