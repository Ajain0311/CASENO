-- CASENO Gaming Platform — Phase 8 Least-Privilege Role Grants
-- Execute as PostgreSQL database owner after applying 20261208140000_phase8_gaming_engine_sessions_achievements

-- Runtime application role permissions (caseno_runtime)
GRANT SELECT, INSERT, UPDATE ON TABLE "game_configuration_versions" TO caseno_runtime;
GRANT SELECT, INSERT, UPDATE ON TABLE "game_sessions" TO caseno_runtime;
GRANT SELECT, INSERT ON TABLE "game_results" TO caseno_runtime;
REVOKE UPDATE, DELETE ON TABLE "game_results" FROM caseno_runtime;

GRANT SELECT, INSERT, UPDATE ON TABLE "player_game_stats" TO caseno_runtime;
GRANT SELECT ON TABLE "achievement_definitions" TO caseno_runtime;
GRANT SELECT, INSERT ON TABLE "player_achievements" TO caseno_runtime;
REVOKE UPDATE, DELETE ON TABLE "player_achievements" FROM caseno_runtime;

-- Read-only reporting/audit role permissions (caseno_readonly)
GRANT SELECT ON TABLE "game_configuration_versions" TO caseno_readonly;
GRANT SELECT ON TABLE "game_sessions" TO caseno_readonly;
GRANT SELECT ON TABLE "game_results" TO caseno_readonly;
GRANT SELECT ON TABLE "player_game_stats" TO caseno_readonly;
GRANT SELECT ON TABLE "achievement_definitions" TO caseno_readonly;
GRANT SELECT ON TABLE "player_achievements" TO caseno_readonly;
