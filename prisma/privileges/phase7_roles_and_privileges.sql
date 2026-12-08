-- CASENO Gaming Platform - Phase 7 Database Privilege Separation Script
-- Builds on prisma/privileges/phase5_roles_and_privileges.sql and phase6_roles_and_privileges.sql.

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.game_categories,
  public.player_game_favorites,
  public.platform_announcements,
  public.player_preferences
TO caseno_runtime;

GRANT SELECT ON TABLE
  public.game_categories,
  public.player_game_favorites,
  public.platform_announcements,
  public.player_preferences
TO caseno_readonly;
