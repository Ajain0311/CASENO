-- CASENO Gaming Platform - Phase 6 Database Privilege Separation Script
-- Builds on prisma/privileges/phase5_roles_and_privileges.sql.
-- Run as the Neon database owner AFTER applying Phase 6 migrations.

-- 1. Runtime role DML access for Phase 6 tables
GRANT SELECT, INSERT, UPDATE ON TABLE
  public.coin_return_requests,
  public.coin_reservations,
  public.temporary_upload_sessions,
  public.attachments
TO caseno_runtime;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.notifications
TO caseno_runtime;

GRANT SELECT, INSERT ON TABLE
  public.coin_return_status_history
TO caseno_runtime;

REVOKE UPDATE, DELETE, TRUNCATE ON TABLE
  public.coin_return_status_history
FROM caseno_runtime;

REVOKE DELETE, TRUNCATE ON TABLE
  public.coin_return_requests,
  public.coin_reservations,
  public.temporary_upload_sessions,
  public.attachments
FROM caseno_runtime;

-- 2. Execute privileges on Phase 6 SECURITY DEFINER wallet helpers
GRANT EXECUTE ON FUNCTION public.caseno_apply_wallet_reservation_delta(UUID, INTEGER, BIGINT) TO caseno_runtime;
GRANT EXECUTE ON FUNCTION public.caseno_settle_reserved_wallet_debit(UUID, INTEGER, BIGINT) TO caseno_runtime;

-- 3. Read-only audit role
GRANT SELECT ON TABLE
  public.coin_return_requests,
  public.coin_return_status_history,
  public.coin_reservations,
  public.temporary_upload_sessions,
  public.attachments,
  public.notifications
TO caseno_readonly;
