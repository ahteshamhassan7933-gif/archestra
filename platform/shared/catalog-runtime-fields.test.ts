import { describe, expect, test } from "vitest";
import {
  isMetadataOnlyEdit,
  METADATA_ONLY_CATALOG_FIELDS,
} from "./catalog-runtime-fields";

describe("isMetadataOnlyEdit", () => {
  const base = {
    name: "github-mcp",
    description: "original",
    serverType: "local" as const,
    localConfig: { command: "node", arguments: ["/srv/index.js"] },
    userConfig: { TOKEN: { type: "string", required: true } },
  };

  test("description-only edit returns true", () => {
    expect(
      isMetadataOnlyEdit(base, { ...base, description: "rewritten" }),
    ).toBe(true);
  });

  test("no change at all returns false", () => {
    // Nothing differs → caller should be running cascade anyway, but
    // returning `false` keeps the predicate's contract simple: "true
    // means there IS a metadata-only diff worth skipping for."
    expect(isMetadataOnlyEdit(base, { ...base })).toBe(false);
  });

  test("non-metadata edit returns false", () => {
    expect(
      isMetadataOnlyEdit(base, {
        ...base,
        localConfig: { ...base.localConfig, command: "bun" },
      }),
    ).toBe(false);
  });

  test("mixed metadata + non-metadata edit returns false", () => {
    // The whole edit must be metadata-only. A simultaneous command
    // change disqualifies it even though description also changed.
    expect(
      isMetadataOnlyEdit(base, {
        ...base,
        description: "rewritten",
        localConfig: { ...base.localConfig, command: "bun" },
      }),
    ).toBe(false);
  });

  test("non-metadata edit on a field that isn't on prev returns false", () => {
    // Field added on next (was absent on prev). Same as "differs".
    expect(
      isMetadataOnlyEdit(base, { ...base, oauthConfig: { name: "x" } }),
    ).toBe(false);
  });

  test("updatedAt/createdAt drift doesn't disqualify a description-only edit (backend call-site shape)", () => {
    // Regression: `Model.update` always bumps `updatedAt`. Without the
    // IGNORED_DURING_COMPARISON guard the predicate would return false
    // for every description-only PUT and the cascade would always fire.
    expect(
      isMetadataOnlyEdit(
        { ...base, updatedAt: new Date("2026-01-01T00:00:00Z") },
        {
          ...base,
          description: "rewritten",
          updatedAt: new Date("2026-01-01T00:00:00.123Z"),
        },
      ),
    ).toBe(true);
  });

  test("DB-only fields on prev (id, organizationId, …) don't disqualify a frontend PATCH-shape next", () => {
    // Regression: frontend passes `item` (full DB row with `id`,
    // `organizationId`, `authorId`, `createdAt`, `updatedAt`,
    // `presetFieldValues`, `labels`, `teams`, etc.) as `prev`, and
    // `transformFormToApiData(values)` as `next` which omits all DB-
    // only fields. Iterating over `Object.keys(next)` only — and
    // skipping IGNORED keys — keeps those absent fields from tripping
    // the predicate.
    const itemFromDb = {
      ...base,
      id: "uuid-of-catalog",
      organizationId: "org-1",
      authorId: "user-1",
      createdAt: new Date("2026-01-01T00:00:00Z"),
      updatedAt: new Date("2026-01-01T00:00:00Z"),
      presetFieldValues: {},
      labels: [{ key: "env", value: "prod" }],
      teams: [],
      authorName: "Alex",
    };
    const apiDataFromForm = {
      ...base,
      description: "rewritten",
    };
    expect(isMetadataOnlyEdit(itemFromDb, apiDataFromForm)).toBe(true);
  });

  test("derived display fields (authorName, toolCount) don't disqualify a description-only edit", () => {
    // Regression: parent PUT cascade loop compares `originalChild`
    // from `findChildren` (list shape via `attachListMetadata` — has
    // `toolCount`, lacks `authorName`) against `updatedChild` from
    // `Model.update` (has `authorName` via `populateAuthorNames`,
    // lacks `toolCount`). Without ignoring those two derived fields,
    // every description-only parent edit would auto-reinstall each
    // child with an author.
    expect(
      isMetadataOnlyEdit(
        { ...base, toolCount: 3, authorName: undefined },
        {
          ...base,
          description: "rewritten",
          toolCount: undefined,
          authorName: "Alice",
        },
      ),
    ).toBe(true);
  });

  test("METADATA_ONLY_CATALOG_FIELDS is the public contract", () => {
    // Tripwire — adding a field here is a behavior change for every
    // call site. The reviewer should explicitly approve any new entry.
    expect(METADATA_ONLY_CATALOG_FIELDS).toEqual(["description"]);
  });
});
