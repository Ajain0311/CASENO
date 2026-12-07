# In-App Notification Architecture (Phase 6)

## 1. Serverless Database-Backed Design
CASENO uses a lightweight PostgreSQL `notifications` table queried through REST APIs with TanStack Query polling (`staleTime: 15s`, `refetchInterval: 30s`), keeping infrastructure **$0/month** and serverless-compatible on Vercel without WebSocket servers, Redis pub/sub requirements, SMS gateways, or third-party push vendors.

## 2. Events & Recipients
Created transactionally via `createReturnNotificationInTx` inside the exact database transaction that mutates request state (respecting `notification.in_app_enabled` and `notification.return_request_enabled`):
- `RETURN_REQUEST_SUBMITTED` → Verified Parent `ADMIN`
- `RETURN_REQUEST_COMPLETED` → Requesting `PLAYER` (on manual approval) or Parent `ADMIN` (on automatic settlement)
- `RETURN_REQUEST_REJECTED` → Requesting `PLAYER`
- `RETURN_REQUEST_CANCELLED` → Verified Parent `ADMIN`
- `RETURN_REQUEST_EXPIRED` → Both `PLAYER` and Parent `ADMIN`

## 3. Ownership Isolation & Endpoints
All notification endpoints (`/api/notifications/*`) require `requireAuth`, `requireActiveAccount`, `requireMfaVerified`, `requirePasswordChanged`, and CSRF on mutations:
- `GET /api/notifications` — Paginated list scoped strictly to `recipientUserId = req.auth.userId`.
- `GET /api/notifications/unread-count` — Fast index-backed (`recipient_user_id, is_read`) unread counter.
- `POST /api/notifications/:id/read` — Marks single notification read (`404` if not owned by caller).
- `POST /api/notifications/read-all` — Marks all unread notifications belonging to caller read.
