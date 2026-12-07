# Attachment Security & Private Object Storage Architecture

## 1. Staged Direct-to-Storage Upload Workflow
CASENO never stores uploaded images as Base64 blobs in PostgreSQL, never writes files to local Vercel ephemeral disks, and never exposes permanent public URLs.

1. **Upload Intent (`POST /api/attachments/upload-intent`)**:
   - Player submits metadata JSON only (`mimeType`, `byteSize`, `originalFilename`, `sha256Checksum`, optional `width`/`height`).
   - API body limit remains `100 KB` (`SECURITY_POLICY.requestLimits.maxJsonBodyBytes`); upload limits never inflate global Express JSON parsing.
   - Server validates allowed MIME types (`image/jpeg`, `image/png`, `image/webp`), byte size (`<= 5 MB` default, `10 MB` hard security ceiling), dimension ceiling (`4096 x 4096`), decoded pixel cap (`16,000,000`), and generates a non-guessable UUID object key (`coin-returns/<playerUserId>/<uuid>.<ext>`), rejecting path traversal (`..`, `/`, `\`, NUL).
   - Fails closed with HTTP `503 STORAGE_UNCONFIGURED` when `STORAGE_PROVIDER=none`.
2. **Direct Browser PUT to Private Signed URL**: Binary bytes flow directly from browser to private object storage without transiting Express serverless RAM.
3. **Upload Completion & Server Inspection (`POST /api/attachments/complete-upload`)**:
   - Downloads bounded bytes from private storage and inspects actual binary magic bytes (`inspectAndValidateImageBuffer`): verifies PNG (`IHDR`), JPEG (`SOF`), or WebP (`VP8`/`VP8L`/`VP8X`) headers match declared MIME, extracts true canvas dimensions, rejects disguised executables/archives/SVG/HTML/PDF payloads, and enforces `maxDecodedPixels` decompression bomb limits.
   - Losslessly strips non-essential EXIF/XMP/comment/text metadata segments (`stripImageMetadataSegments`) for JPEG/PNG buffers before finalizing the `STAGED` `Attachment` row.
4. **Atomic Claim on Coin Return Submission (`POST /api/player/coin-returns`)**:
   - Locks `attachments` row `FOR UPDATE`, verifies `uploader_user_id === player.userId`, `status === 'STAGED'`, `return_request_id IS NULL`, and unexpired staging TTL (`1 hour`), then binds `status = 'ATTACHED'` with `@unique return_request_id` (`trg_prevent_attached_attachment_tampering` blocks reassignment or deletion).
5. **Authorized Retrieval (`GET /api/attachments/:id/access`)**:
   - Backend enforces access strictly for: owning `PLAYER`, verified parent `ADMIN` (`user_hierarchy`), or `SUPER_ADMIN` (cross-Admin access returns `404` and logs `AUTHZ_VIOLATION`).
   - Returns an ephemeral signed read URL (120-second TTL). Signed URLs are never persisted in `audit_logs` or `pino` logs.

## 2. Fail-Closed Storage & Optional vs Mandatory Attachments
- When `STORAGE_PROVIDER=none`:
  - All `/api/attachments/*` endpoints return `503 STORAGE_UNCONFIGURED`.
  - If `return_request.attachment_required === false` (initial default), valid attachment-free return requests succeed.
  - If `return_request.attachment_required === true`, `POST /api/player/coin-returns` fails closed (`503 STORAGE_UNCONFIGURED`).
- **Vercel Blob vs Supabase Storage Free-Tier Note**: `SupabasePrivateStorageProvider` implements private authenticated/signed REST APIs natively over Node `fetch`; `vercel_blob`, `r2`, and `cloudinary` remain unprovisioned until private-bucket capabilities & credentials are verified in Phase 11.

## 3. Bounded Orphan Cleanup & Retention (Pending BA Confirmation)
- Unclaimed `TemporaryUploadSession`s expire after `15` minutes; unattached `STAGED` `Attachment`s expire after `1` hour and can be explicitly discarded by the Player (`DELETE /api/attachments/:id/unclaimed`) or removed in bounded batches (`POST /api/super-admin/coin-returns/maintenance/cleanup`, max `25` objects/call).
- PostgreSQL constraints & triggers guarantee cleanup **cannot delete any attachment referenced by a `CoinReturnRequest`**.
- Settled attachment retention defaults to `return_request.attachment_retention_days = 90` (pending BA & legal confirmation).
