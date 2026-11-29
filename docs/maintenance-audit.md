# Printessa — technical and product audit

This branch now covers a broader reliability and product-quality review, not only cleanup.
The goal is to improve the existing 3D-printing storefront without removing working features
or changing production data.

## Confirmed repository findings

- The repository contains 26 Supabase migration files: 20 historical migrations (001–020)
  and six forward hardening migrations (021–026). The duplicate timestamp previously shared
  by 014 and 016 has been corrected in this branch: migration 016 now uses
  `20261122124500`, placing it after 015 (`20261122123000`) and before 017
  (`20261122130000`). The SQL body is unchanged. This source rename does not authorize
  deployment: reconcile any target database's migration history before applying or marking
  migrations, because an already-recorded old version may need an explicit migration-history plan.
- The production project records two migration versions that are absent from this repository.
  This is a deployment blocker until the history and live schema are reconciled read-only.
- CI now runs on `maintenance/**`. The last fully completed baseline run before the current
  reliability changes passed lint, typecheck, unit tests and production build.
- `ProductEdit.tsx` is approximately 65 KB and still combines product loading/saving, media,
  options, variants and deletion. Pure helpers for variant combinations and media storage paths
  have already been extracted and tested. Further extraction should be incremental.
- `manufacturing_materials` and `materials` represent different business concepts and must
  not be merged: manufacturing pricing uses gram-level material data; product costing uses
  kilogram-level material costs.
- Manufacturing price calculations in the browser are estimates. PostgreSQL remains the
  authoritative source for quotes and order totals.
- Notification state/subscriptions and notification presentation have separate responsibilities;
  do not merge them without evidence of duplicated subscriptions or queries.

## Reliability fixes added on this branch

- Added `src/lib/cart-storage.ts` to treat browser local-storage content as untrusted input.
  It validates required fields, rejects invalid prices and quantities, reconstructs stable line
  keys, limits quantities and ignores duplicate product/variant lines.
- Added unit tests for valid legacy cart data, malformed values, quantity limits, duplicates,
  invalid JSON and non-array storage.
- Hardened checkout submission so thrown network failures and incomplete RPC responses show a
  recoverable message, preserve the cart and always release the submitting state.
- Added cancellation guards to delivery lookups so a slower response for a previous wilaya cannot
  overwrite the current commune or pickup-point lists.
- Added explicit handling for failed delivery quote and location lookups.
- Hardened custom-request estimation against slow/stale responses, invalidated old calculations
  when inputs change, and ensured network failures release the loading state.
- Hardened custom-request submission, order tracking, quote decisions and order confirmation
  against thrown network failures while keeping customer-submitted files/cart data available.
- Restored the promised manual custom-request path: customers can now complete contact and
  delivery details and submit a request without dimensions or an automatic estimate. When an
  estimate is available, its acceptance remains required before submission.
- Added loading, error and retry states for the custom-request page's materials, wilayas, communes
  and pickup-point lookups. Delivery fields now indicate when destination data is loading and
  prevent submission while required destination data is unavailable.
- Applied the same recoverable loading/retry pattern to checkout's wilaya, commune, pickup-point
  and delivery-quote lookups so a transient reference-data failure no longer silently leaves the
  customer with empty delivery selectors. Custom manufacturing estimates and checkout delivery
  quotes also expose a direct retry action after an RPC/network failure. The product catalogue now
  surfaces category-load failures and lets customers retry without blocking product browsing.
- Hardened the owner dashboard retry flow and settings load/save flow so network failures do not
  leave permanent loading states or silently replace existing settings with blank values.
- Made owner sign-out continue even if the audit-event RPC is unavailable.
- Hardened order status changes, archiving and permanent deletion so network failures release
  busy states and tell the owner to verify the result before retrying. The owner order list and
  notification deep links now also handle rejected network requests without leaving the list
  permanently loading.
- Hardened custom-request quote creation, status changes, quote approval/rejection and the
  multi-step request/file deletion workflow so interrupted requests remain recoverable. The
  owner request list and notification deep links now also catch failed network requests and release
  their loading state.
- Added an explicit error and retry state to the owner product list instead of presenting a
  failed product query as an empty catalogue.
- Hardened the delivery administration screen: parallel wilaya data loads are guarded against
  stale responses, query failures are visible, delay ranges are validated, and deleting a pickup
  point now requires confirmation.
- Fixed category management silently discarding save errors. SEO fallback is now used only when
  the SEO columns are genuinely missing; connection/permission failures no longer masquerade as
  an unapplied migration.
- Made public product detail distinguish a network/loading failure from a genuinely missing
  product, added retry, and prevented a slower previous product request from replacing the
  currently selected product.
- Made product editing reject invalid prices, stock, production lead times and weights before
  saving; failed product/media loads are now surfaced instead of silently presenting incomplete
  data. Product editor requests are sequence-guarded so switching between products cannot let an
  older product's images, options or variants overwrite the current editor.
- Improved gallery safety: if changing the primary image fails, the editor attempts to restore the
  previous primary image and reports when restoration also fails; deleting the current primary
  image now reports if a replacement primary image could not be set.
- Hardened the owner notification center against stale overlapping loads and rejected network
  requests; failed read-state updates now return a recoverable error instead of leaving an
  unhandled promise rejection.
- Hardened both material-cost and manufacturing-pricing administration: failed initial loads no
  longer appear as empty catalogues or allow default pricing to be saved; mutations now recover
  from network errors, and prices, densities, multipliers, stock-related values and quantity
  discount tiers receive explicit validation.
- Added a non-blocking dependency-audit report to CI and an isolated npm 11 update workflow.
  The workflow applied compatible non-breaking updates, ran lint/typecheck/tests/build successfully,
  and committed the validated lockfile. The latest CI `npm audit` now reports 0 vulnerabilities
  (previously 14: 2 low, 11 moderate, 1 high).
- Fixed a customer-facing cart defect for products using the legacy `available_colors` field:
  choosing two different colors for the same base product now creates distinct cart lines instead
  of merging quantities. The selected color survives local-storage reloads and is carried into the
  order note, which is shown on customer confirmation and in the owner order view. Legacy cart
  entries without a color remain compatible.
- Added tests for color-specific cart line identity and legacy cart parsing.
- Aligned the customer cart with the database's 20-line order limit. New distinct cart lines are
  blocked with clear feedback once the limit is reached; existing oversized carts can be reduced
  manually and checkout refuses to submit until they fit. The server-side limit remains unchanged.
- Product cards now calculate availability from active option values and variant-level stock or
  made-to-order flags. Previously a product with zero base stock could be shown as exhausted even
  when one of its selectable variants was available.
- Hardened the catalogue and category pages against stale search responses and rejected network
  requests; category failures now have a retry state rather than appearing as a missing category.
- Hardened the storefront home-page catalogue load and public store-settings load against thrown
  network failures.
- Corrected route-level SEO behavior: the store layout now restores page metadata when navigating
  between routes, while product/category metadata can override the route defaults. Optional
  description, keywords and social-image tags are removed when absent so a previous product's
  metadata does not leak onto the next page.
- Customer-specific cart, checkout, order-confirmation and tracking routes now receive
  `noindex,nofollow` metadata so private customer workflows are not intentionally offered to
  search engines.
- The 3D viewer now resets its loading state when a product model URL changes and exposes a retry
  action after model/import failures. Retrying now remounts the custom viewer element so the same
  failed model URL is actually requested again instead of leaving the old failed element mounted.
- Product deletion now traverses nested Storage folders (including option-value images), checks
  whether each public object URL is still referenced before deleting it, and always releases the
  busy state. If the database deletion succeeds but cleanup cannot be confirmed, files are kept
  and the owner is told that manual cleanup may be needed.
- Product option and variant management now catches interrupted create/update/delete operations,
  validates integer stock and price inputs, confirms destructive variant/value removal, and disables
  repeated variant-creation actions while a batch is running.
- Deleting an option or option value is now blocked while any loaded variant references
  it; if variant loading failed or a variant batch is still being created, deletion is blocked
  until the data is safe to change. This prevents cascading deletion of option-value links from
  leaving orphaned or ambiguous variants.
- Deleting a gallery image, option, option value or variant checks gallery, variant and
  option-value records before removing its uploaded image; replacing an option/variant image uses
  the same cross-table check. Product-wide deletion now checks all three image-reference tables
  before removing any product-images object. Shared files are preserved, missing optional image
  columns are handled safely, and failed reference checks surface a warning rather than risking
  deletion of shared media.

## Migration deployment blockers

- The source-level duplicate version identifier has been fixed on this branch. The 26
  migration files now have 26 unique 14-digit versions in chronological filename order.
  Migration 016 was renamed from `20261122120000_016_...` to
  `20261122124500_016_...`; its SQL contents were not changed. The database-history mismatch
  remains a separate deployment blocker, so do not push these migrations to any existing database
  until its `supabase_migrations.schema_migrations` records and live schema are reconciled.

## Client backend isolation still required before delivery

- The database audited is LUNDER's production Supabase project, not a verified Printessa backend.
  The Printessa deployment environment was not inspected. Before launch, verify that the client
  has a separate Supabase project, storage, keys and data; never deploy the client site with
  LUNDER production credentials or customer/order data.

## Client rebranding still required before delivery

- The repository is the separate Printessa client copy, but `index.html`, the storefront layout,
  homepage, footer and static SEO generator still contain LUNDER's 3D Studio name and copy.
  This inherited branding must be replaced with the client's confirmed name, logo, palette and
  approved business content before public launch. Do not invent client contact details, claims,
  colors or logo artwork while doing technical maintenance.

## Remaining product data-model improvement

- For products using the legacy `available_colors` field without structured option variants,
  the selected color is now kept as a distinct cart line and carried into the order note shown to
  the customer and owner. This fixes the previous customer/owner visibility loss without changing
  the existing SQL schema.
- A dedicated validated order-item option snapshot would be more robust than storing this legacy
  selection in a free-text note. Treat that as a future forward-migration improvement only after
  production migration history is reconciled and an isolated database test is available.

## Dependency review — resolved on the current maintenance head

- The current lockfile was updated through a separate compatible dependency-maintenance pass.
  The latest successful scan on `eff1a703e8bd8f80853a769663a4e45a3fa34c43` completed `npm ci`
  and reported `found 0 vulnerabilities` (info, low, moderate, high and critical all zero).
- GitHub Actions were upgraded from the Node.js 20 action runtime to Node.js 24-compatible
  releases. CI now fails if npm audit cannot return metadata or reports any vulnerability; the
  dependency-candidate workflow also refuses to commit a lockfile while any advisories remain.
- This is a result for the current lockfile and scan date, not a guarantee that future dependency
  releases will remain vulnerability-free.

## Database and security review — outstanding

- Keep all 20 migration files unchanged unless a concrete defect is proven. Intentional
  `CREATE OR REPLACE` revisions and later security hardening are part of the historical sequence.
- Production migration-history mismatch remains unresolved. No production schema, grants,
  migration history or data have been changed.
- Review SECURITY DEFINER functions and EXECUTE grants by call path. Migration 025 now removes
  anonymous execution from the owner-only RPCs used by the admin screens while retaining
  authenticated execution for their in-function owner checks. It also removes API-role execution
  from internal calculation/trigger helpers; the guest upload-policy helper remains callable by
  anon because Storage RLS evaluates it for guest uploads. These grant changes are draft-only and
  still require isolated database regression tests.
- A live read-only grant inspection confirmed two high-priority database exposures:
  `manufacturing_calculate_full(...)` is callable by anon/authenticated and returns internal
  material/printing/production cost and margin fields; `next_order_number()` is callable by
  anon/authenticated and can consume order-number sequence values without creating an order.
  The guest checkout/request wrappers run as the postgres function owner, so the internal helper
  grants and sequence privileges can be tightened in a tested forward migration without removing
  guest checkout. No production grants were changed. See
  `docs/production-database-audit.md` for the exact ACL evidence and safe remediation plan.
- Guest COD orders and custom requests now have conservative per-phone server-side limits,
  serialized with advisory locks. This reduces repeated submissions from one number but is not
  IP/device-based bot protection; an attacker can rotate phone numbers. Add a trusted challenge or
  edge-layer rate limit before a high-traffic public launch.
- The private custom-request Storage bucket now limits each idempotency-key folder to 10 objects,
  validates the path belongs to the submitted request, and compares extension/kind against Storage
  MIME/size metadata. Important limitation: Storage MIME metadata is supplied with the upload and
  is not byte-level content inspection. A trusted server/Edge Function validator is still needed
  before treating uploaded content as safe. A safe orphan-retention policy is also required.
- Product 3D models are now stored in a private bucket. Anonymous signed-URL reads are allowed
  only when the model is referenced by a published product; the owner retains access to draft
  models. The storefront now resolves temporary signed URLs before rendering.
- The internal order-number sequence function is no longer executable by anon/authenticated API
  roles. Tracking counts failed attempts only, serializes checks by a phone-derived key, and does
  not store arbitrary unknown order numbers; changing the order number no longer bypasses the
  per-phone attempt limit.
- A live policy comparison also identified 11 provably redundant owner SELECT policies that
  duplicate existing `FOR ALL` owner policies with the same role and predicate. They can be
  removed in a forward migration after isolated RLS regression tests; no production policies were
  changed.
- Review the `manufacturing_materials_public` view and its security-invoker behavior against the
  intended public material catalogue before changing it.
- Review missing FK indexes, RLS policy performance advisories and unused indexes against actual
  query patterns. Do not make blanket index or policy changes.
- Test SQL behavior, RLS, grants, storage policies and trigger behavior on a disposable database
  before proposing any forward migration.

## Remaining product and source audit

1. Trace every customer journey: browse, product options, cart, checkout, confirmation, tracking,
   custom request, quote approval and request status.
2. Trace every owner journey: product/category management, images and 3D models, orders, delivery,
   custom requests, manufacturing pricing, cost configuration, settings and audit history.
3. Check every asynchronous screen for loading, empty, error, retry and stale-response states.
4. Verify all destructive actions have confirmation, server-side authorization and clear results.
5. Check accessibility, mobile layout, image/3D performance, SEO metadata and route fallbacks.
6. Add focused tests for each confirmed bug before or with its fix.
7. Keep changes in this maintenance branch and require passing CI before considering the PR ready.

## Additional whole-site fixes from the continued audit

- Strengthened 3D upload validation: GLB files must have a complete GLB 2.0 header, matching declared file length, a JSON first chunk and valid glTF 2.0 asset metadata. Standalone GLTF JSON must also contain the required glTF 2.0 asset metadata. External resource references are rejected for both formats because the upload flow stores one model file only. Added focused unit tests for malformed documents and headers.
- Owner profile loading now catches rejected network requests as well as Supabase-returned errors. A failed profile request releases the authentication loading gate and leaves the account without owner privileges rather than hanging the protected area.
- The admin sidebar request badge now survives transient refresh failures and stale overlapping responses. It counts all new/reviewing custom requests, including the manual requests that intentionally have no automatic estimate.
- Custom-request attachment removal now catches rejected Storage requests and keeps the attachment visible until removal is confirmed.
- Unknown nested routes inside the owner area and storefront now redirect to a valid section entry instead of rendering an empty layout.
- The SEO generator previously exited successfully when Supabase credentials or the public site URL were missing. On Vercel this could publish a build without the generated HTML files targeted by the SEO rewrites, or a storefront that only displays its missing-configuration notice. Vercel production builds now fail fast when required Supabase/site URL configuration is absent; local unconfigured builds still skip dynamic SEO generation for development.
- The public information page now has loading, error and retry states; external social links are restricted to HTTP(S) URLs.
- Non-submit buttons in the reviewed navigation, category, product-editing and catalogue controls now explicitly declare `type="button"`, avoiding accidental form submission defaults.
- The owner sidebar's background request count refresh and the public information-page settings load no longer create unhandled promise rejections when the network is interrupted.
- Latest successful full CI on maintenance commit `2a4b1508f5f742660749554352537e0aa26cc208`: migration-version report, dependency security gate, lint, typecheck, unit tests and production build passed; npm audit reported zero vulnerabilities. This earlier run included the then-current migrations 021–027; the later consolidation of tracking logic has not yet been validated by CI. GitHub CI does not execute SQL against PostgreSQL.

## Latest server-side security work

- Migration 021: bind custom-request uploads to the request idempotency key, cap each upload folder at 10 objects, validate filename/extension and compare them with Storage MIME/size metadata. This metadata is not proof of file bytes; server-side content inspection remains open. Restrict the upload policy to the expected object path shape. Revoke direct API execution of `next_order_number()`.
- Migration 022: make `product-models` private. Public signed reads are limited by RLS to objects referenced by published products; owner reads remain available. The storefront requests a one-hour signed URL for 3D previews.
- Migration 023: adds the orders-by-phone index and the final phone-keyed tracking counter. Failed/malformed tracking lookups return NULL rather than raising an exception, so the counter commits. The guest COD limit (five orders per phone per ten minutes) is enforced by the final create_guest_order() definition in migration 024; custom-request limits are in 021.
- Migration 024: persist whether each order line actually reserved stock, and whether that reservation came from a variant. Validation and decrement now target the same stock row; variants with a NULL stock override inherit the parent product stock. Reservation occurs while product/variant rows are locked, preventing duplicate cart lines from overselling. Missing delivery quotes are rejected before order creation. Cancellation restores the original stock source even if the owner later changes the made-to-order setting; deleted variants are not credited to the parent product. Legacy rows retain a best-effort fallback because their original reservation state was not stored. The storefront availability checks now use the same inherited-stock rule.
- These migrations are drafts on the maintenance branch only. They have not been applied to any database. SQL/RLS/Storage behavior still needs execution against a disposable Supabase project before production use.
- Rate limits are per phone, not per IP/device. They are abuse friction, not a complete CAPTCHA/bot defense. Orphan-upload cleanup and a trusted edge-level rate limit remain open.


- Migration 025: remove anonymous EXECUTE grants from owner-only order, quote, request-deletion and owner-event RPCs while retaining authenticated execution for their internal owner checks. Revoke API-role execution from internal calculation/trigger helpers and pin `search_path` to `pg_catalog, public, pg_temp` for every existing SECURITY DEFINER function in the exposed `public` schema. The explicit anon revoke for `set_order_status` is also included in migration 024.
- Migration 026: a database trigger blocks deletion of a product or variant while any pending, confirmed or shipped order still references it. This preserves the inventory row needed for later cancellation/restoration; the admin UI now explains the block instead of showing a generic deletion error.
- Migration 023 now contains the final persistent phone-keyed tracking counter. Failed lookups return NULL rather than raising an exception, ensuring PostgreSQL commits the counter; after eight failures in 15 minutes, subsequent lookups return the same generic not-found result until the window expires.
- Follow-up tracking review found two defects in the original attempt limiter: unknown order numbers were not counted, and inserting an attempt immediately before raising a PostgreSQL exception rolled the insert back. The final implementation is now consolidated into migration 023: one aggregate row per phone-derived key, malformed/incorrect lookups counted, eight failures per 15-minute window, and NULL returned for invalid lookups so the counter commits. The storefront already maps an empty result to its generic not-found message. The raw phone is not stored.
- Follow-up inventory review found that a variant with a NULL stock override could be validated against parent stock but decremented on the NULL variant row. The checkout SQL and catalogue/product detail now consistently inherit parent stock, and stock is decremented under row locks before order items are inserted (the transaction rolls back if later validation fails).
- These changes remain draft SQL/source changes. No SQL migration has been applied to a database; validate the complete chain, grants, RLS, Storage behavior and trigger paths on a disposable Printessa Supabase project first.

## Guardrails

- Do not modify the original LUNDER repository.
- Do not modify `main` directly or merge this draft PR during the audit.
- Do not change production Supabase data, schema, grants or migration history.
- Do not rename, squash, reorder or delete the existing 20 migration files.
- Do not remove a feature merely because its implementation is large or visually similar to
  another feature.
- Keep existing business rules, DZD pricing, COD checkout, Algerian wilaya/commune data,
  owner-only administration, custom manufacturing and 3D product viewing intact.


## Migration timestamp correction — 2026-11-28

The duplicate version identifier for migrations 014 and 016 was corrected in the maintenance
branch by renaming only migration 016 to `20261122124500_016_flexible_custom_requests.sql`.
Its SQL body is byte-for-byte unchanged. The resulting order is 014 (12:00), 015 (12:30),
016 (12:45), 017 (13:00). This fixes the repository filename collision only; it does not
reconcile or alter any database migration history. Existing databases must be checked before
running `supabase db push`, because they may have recorded the old version identifier.

## Forward migrations 021–026 — purpose

- 021: binds guest-upload paths to an idempotency key, enforces a per-request file cap and
  metadata/extension checks, adds a per-phone custom-request limit, and removes direct API access
  to the internal order-number sequence helper.
- 022: makes product 3D models private and grants signed-link access only for published products
  to guests, while preserving owner access to draft models.
- 023: adds the phone-keyed tracking counter and final tracking RPC. Failed and malformed lookups count toward an eight-attempt, 15-minute window; the counter persists because failed lookups return NULL instead of raising. The orders-by-phone index supports the COD limit in 024.
- 024: snapshots whether stock was reserved from a product or variant when an order is created,
  so cancellation restores stock to the correct source even if product settings later change.
- 025: reduces API execution privileges for owner-only/internal RPCs and pins safe
  `search_path` values on SECURITY DEFINER functions.
- 026: prevents deleting products/variants still referenced by active orders, protecting later
  cancellation and stock restoration.


All six are forward migrations and remain untested against a dedicated Printessa database.
No production database was modified by this source change. The tracking implementation from the
unapplied 027 draft has been consolidated into 023, and the superseded 027 file was removed.
This consolidation is safe for this draft branch because these forward migrations have not been
applied to any database; do not repeat this operation after deployment.

- Additional orphan-object cleanup: migration 023 now drops `public.tracking_attempts`, the legacy rate-limit table created in migration 005. The final `track_order()` uses `tracking_rate_limits`; inspection of the full migration chain found no later references to `tracking_attempts`. This removes only ephemeral throttle counters, not orders or customer data.


## Final audit remediation — 2026-11-28

The follow-up maintenance branch `maintenance/final-audit-fixes` contains these source-only changes:

- Consolidated the duplicate `react-router-dom` imports in `src/pages/admin/AdminLogin.tsx`.
- Updated `scripts/generate-seo.mjs` to paginate Supabase REST reads in 1,000-row windows for products, categories, optional SEO fields and product images. This avoids silently omitting catalogue records beyond the API's default page size.
- Optional SEO metadata now falls back only when the expected optional column is genuinely missing. Permission, network, server, and unrelated schema errors fail the build instead of being misreported as an unapplied SEO migration.
- Added `scripts/check-migration-versions.mjs` and made CI fail on malformed migration filenames, duplicate 14-digit versions, or non-chronological filename order.
- Corrected the README's migration section to describe the resolved migration 016 filename collision while retaining the separate target-database history reconciliation warning.

No SQL migration, database, Storage object, production credential, or deployment was changed. LUNDER-derived public branding and order-number prefixes remain intentionally untouched until the client's approved Printessa identity and order prefix are confirmed. The apparently unused product-cost UI/helper files were not deleted because removing them could remove intended product functionality; that decision needs a product-level confirmation.

CI validation for this branch is pending. Do not merge until the workflow passes lint, typecheck, unit tests, dependency audit, migration filename validation and production build.
