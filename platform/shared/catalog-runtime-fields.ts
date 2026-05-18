/**
 * Catalog edits whose ONLY changed fields are in this set don't need to
 * reinstall running servers — these are pure display/metadata, with no
 * effect on the K8s pod's runtime wiring or on what gets sent on the
 * wire. Edits to anything else fall through to the regular cascade.
 *
 * Intentionally conservative — starts with `description` only.
 *
 * SAFETY NOTE: adding a field here is the dangerous direction. Any
 * non-metadata field that ends up in this list will let runtime-
 * affecting edits silently skip the cascade — i.e. an installed
 * server keeps running on a stale config, with no UI hint that a
 * reinstall is needed. Each new entry needs reviewer sign-off that
 * the field can NEVER influence the pod spec, env, args, image,
 * transport, auth, or any wire-level behavior. Conversely,
 * *removing* a metadata-only field is harmless — it just loses the
 * skip optimization and the user sees the cascade modal again.
 */
export const METADATA_ONLY_CATALOG_FIELDS = ["description"] as const;

/**
 * Keys ignored during comparison because they're either DB-managed
 * (timestamps that update on every write) or identity columns the
 * caller can't change via PUT/PATCH. They're never indicative of a
 * "user-intended edit" so the predicate must not pivot on them.
 */
const IGNORED_DURING_COMPARISON = new Set<string>([
  // DB-managed
  "createdAt",
  "updatedAt",
  // Identity / lineage (caller can't change via PUT)
  "id",
  "organizationId",
  "authorId",
  // Derived display/aggregation fields — present on some read paths and
  // absent on others, even when nothing user-meaningful has changed.
  // `authorName` is added by `populateAuthorNames` (callers: findById,
  // findAll, Model.update return) but NOT by `findChildren`'s
  // list-shape return, so the parent cascade loop's comparison of
  // `originalChild` vs `updatedChild` would otherwise see it as a
  // diff and cascade-reinstall every child on description-only edits.
  // `toolCount` is added by `attachListMetadata` (list shape) but not
  // by `Model.update`; symmetric concern.
  "authorName",
  "toolCount",
]);

/**
 * Returns true iff every field that differs between `prev` and `next`
 * is in `METADATA_ONLY_CATALOG_FIELDS`. Returns false if any non-
 * metadata field differs OR if nothing differs at all.
 *
 * Iteration is over `Object.keys(next)` only — this matters most for
 * the frontend, where `next` is a sparse form-shaped payload and
 * `prev` is the full DB-shaped row (with `presetFieldValues`,
 * `labels`, `teams`, `authorName`, `toolCount`, child IDs, …). A
 * union-of-keys iteration would constantly fall through on those
 * DB-only fields. The backend's call site passes two full rows so
 * the key sets match anyway.
 *
 * Comparison is vanilla `JSON.stringify` per key with no normalization.
 * When the two snapshots happen to differ in some non-metadata field
 * that doesn't represent a real edit (e.g. form-vs-DB shape drift on
 * `localConfig`), the predicate falls through to `false` and the
 * cascade modal fires — same as the pre-fix baseline. The
 * optimization kicks in cleanly when both snapshots are byte-identical
 * except for description. There is no path through here to a missed
 * reinstall.
 */
export function isMetadataOnlyEdit(
  prev: Record<string, unknown>,
  next: Record<string, unknown>,
): boolean {
  const metadataKeys = new Set<string>(METADATA_ONLY_CATALOG_FIELDS);
  let metadataDiffFound = false;
  for (const key of Object.keys(next)) {
    if (IGNORED_DURING_COMPARISON.has(key)) continue;
    if (JSON.stringify(prev[key]) === JSON.stringify(next[key])) continue;
    if (!metadataKeys.has(key)) return false;
    metadataDiffFound = true;
  }
  return metadataDiffFound;
}
