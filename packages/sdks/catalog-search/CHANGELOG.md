# @epcc-sdk/sdks-catalog-search

## 0.10.0

### Minor Changes

- 99652de7: Regenerate from the upstream `catalog_search` spec (spec version 26.1231.8773309, published 2026-12-31T10:56:15Z).

  Adds 4 exported symbols.

## 0.9.1

### Patch Changes

- d4d26e93: Regenerate from the upstream `catalog_search` spec (spec version 26.1217.8708989, published 2026-12-17T11:04:23Z).
- Updated dependencies [4f8ef61c]
  - @epcc-sdk/sdks-runtime@0.2.0

## 0.9.0

### Minor Changes

- bc668da6: Regenerate from the upstream `catalog_search` spec (spec version 26.1203.8608112, published 2026-12-03T09:59:36Z).

  Adds 28 exported symbols, including `bulkSearchOverrides`, which creates or updates the search overrides of up to 100 products in one request.

  Some types change, so existing code can stop compiling:

  - On a search override, `expires_at` is now `applies_to_releases_created_until`.
  - `SearchOverrideField.owner`, `IndexableField.search_name`, `IndexableFieldsAttributes.categories_include_slugs` and `IndexableFieldsAttributes.index_variation_options` are now required. Code that builds these types, such as test data, must set them.

## 0.8.0

### Minor Changes

- b179e110: Regenerate from the upstream `catalog_search` spec (spec version 26.1104.8438036, published 2026-11-04T10:00:48Z).

  Adds 10 exported symbols.

## 0.7.0

### Minor Changes

- 7e6c5899: Regenerate from the upstream `catalog_search` spec (spec version 26.1102.8426924, published 2026-11-02T13:48:31Z).

  Adds 54 exported symbols.

## 0.6.1

### Patch Changes

- abade3e3: Rewrite the README: install, quick start, credentials, Zod schemas and MCP tools, checked against the package exports.
- Updated dependencies [abade3e3]
  - @epcc-sdk/sdks-runtime@0.1.1

## 0.6.0

### Minor Changes

- e003cd0a: The `/mcp` export now targets MCP SDK v2. Register its tools on an `McpServer` from `@modelcontextprotocol/server` with no adapter. The optional peer dependency is now `@modelcontextprotocol/server` `^2`, in place of `@modelcontextprotocol/sdk`.

  This is a breaking change for `/mcp` consumers:

  - `Tool`, `ToolConfig` and each handler use v2's types. `outputSchema` is a Standard Schema.
  - A handler takes v2's request context as its second argument and passes `ctx.mcpReq.signal` to the API call, so a cancelled MCP request aborts it. A wrapped handler passes `ctx` through as before.

  Tool names, descriptions, risk tiers and zod schemas do not change. MCP SDK v2 lists input schemas as JSON Schema 2020-12, so a schema shared within a tool's input is now listed under `$defs` in place of `definitions`. The main entry does not change.

## 0.5.0

### Minor Changes

- 08493783: `@epcc-sdk/sdks-catalog-search` has a new `/mcp` export. It has one Model Context Protocol (MCP) tool factory for each of its 40 operations, such as `listIndexableFieldsTool`, and `tools()`, which returns all 40. A factory returns the `name`, `config` and `handler` that `McpServer.registerTool` takes. Without a `client`, a tool uses the package's module level `client`, which has no credentials until you configure it. `@modelcontextprotocol/sdk` is an optional peer dependency. The main entry does not change.

## 0.4.0

### Minor Changes

- 349317cf: The `/zod` export now generates Zod 4 schemas, and each schema carries its description from the spec. `z.toJSONSchema()` includes those descriptions.

  The `zod` peer dependency moves from `^3.22.0` to `^4.0.0`. Upgrade `zod` to 4 and upgrade every `@epcc-sdk` package that has a `/zod` export at the same time. The packages cannot share one install of zod while their peer ranges are on different majors. The SDK functions and types do not change.

  Zod 4 validates `format: uuid` fields strictly. A value whose version or variant digits do not follow RFC 9562 now fails to parse, although Zod 3 accepted it. Validation errors use Zod 4's issue format. For example, a missing enum value is reported as `invalid_value` where Zod 3 reported `invalid_type`.

  `@epcc-sdk/sdks-nextjs` accepts `@epcc-sdk/sdks-shopper` 0.8 as a peer dependency, as well as 0.7.

## 0.3.0

### Minor Changes

- b1c89251: The `/zod` schemas parse `int64` values as `number`, the type the TypeScript types already use, instead of `bigint`. A value validated with the schema can now be passed straight to the operation or field that takes it.

  - `z.coerce.bigint()` becomes `z.number().int()` behind a step that turns a string into a number, so a query string value such as `"20"` still parses, to `20`.
  - The bounds the specification declares stay, as plain numbers. The 64-bit range of the format itself is no longer emitted, because a `number` cannot hold it.
  - No `BigInt(…)` is left in the generated schemas.

  The TypeScript types, the SDK functions and the exported names do not change.

  Breaking in practice, although the version is a minor:

  - `.parse()` returns a `number` where it returned a `bigint` for `zTextMatchInfo`, and for the schemas built from them. Code that compared the result with a `bigint` literal such as `20n`, or did `bigint` arithmetic on it, needs to use numbers.
  - Responses are affected too: `.parse()` of a response now returns `number` for `num_tokens_dropped` on a search hit's `text_match_info`.
  - Only strings are converted. A boolean is rejected, where `z.coerce.bigint()` turned `true` into `1n` and `false` into `0n`. `null` on a required field is still rejected.
  - `z.input` of the affected schemas is now `unknown`, because `z.preprocess` in Zod v3 types its input that way.

## 0.2.0

### Minor Changes

- c8863c14: Regenerate the catalog search SDK with `@hey-api/openapi-ts` 0.99.0 (previously 0.61.2), add
  `createCatalogSearchClient`, and publish the Zod schemas.

  The package still generates from the `catalog_search-standalone@v1` bundle. The specification
  is unchanged in this repository; the bundle now applies two preprocessors to it, both listed
  below.

  What is new:

  - `createCatalogSearchClient` binds the generated `createClient` and `createConfig` to
    `@epcc-sdk/sdks-runtime`, so one install and one call give you a client with a caching
    token source, the `auth` hook and a `fetch` that refreshes and replays once on a 401 and
    backs off on a 429 or a 408, and on a 500, 502, 503, 504 or a transport failure where a
    replay cannot duplicate work.

    ```ts
    const client = createCatalogSearchClient({
      baseUrl: "https://euwest.api.elasticpath.com",
      clientId: process.env.EPCC_CLIENT_ID!,
      clientSecret: process.env.EPCC_CLIENT_SECRET!,
    })
    ```

    Credentials are resolved from `source`, `provider`, `token`, `clientId` plus
    `clientSecret`, or `clientId` alone for the implicit grant. `retry`, `storage`,
    `leewaySeconds`, `fetch` and `config` tune the rest; `config` is merged last, so
    anything the factory chose can be overridden. The runtime helpers are re-exported from
    the package root, so a consumer who assembles the stack by hand still installs only this
    package.

  - Zod schemas for every request body, path, query and response are generated and exposed on
    the `@epcc-sdk/sdks-catalog-search/zod` subpath. `zod` is an optional peer dependency (3.x)
    and the root entry never imports it. `zTextMatchInfo` coerces `num_tokens_dropped`, which
    the specification declares `int64`, to `bigint`, as the zod plugin does for every `int64`;
    the TypeScript types keep it `number`.

  Breaking in practice, although the version is a minor:

  - The `@hey-api/client-fetch` dependency is gone. The fetch client is vendored into
    `src/client/{client,core}`, and the root entry exports `createClient`, `createConfig`,
    the shared `client` instance and the `Client`, `Config`, `CreateClientConfig`,
    `RequestOptions` and `RequestResult` types. Import those from this package instead of
    from `@hey-api/client-fetch`, which is deprecated.
  - The shared `client` instance now carries a default base URL of
    `https://euwest.api.elasticpath.com`; before, it had none. The specification already lists
    EU West first; the region is set in the generator config as well, so a refresh that
    reorders the servers cannot change it.
  - The base URL is the host, with no `/v2`. The specification's server URLs end in `/v2`, but
    the service answers at `<host>/pcm/...` and returns 404 at `<host>/v2/pcm/...`, so the
    bundle drops the `/v2` and `ClientOptions` lists `https://euwest.api.elasticpath.com` and
    `https://useast.api.elasticpath.com`. A client configured with a `/v2` base URL gets a 404
    on every operation; pass the host.
  - The ten `date-time` fields are typed `string`, not `Date`: `created_at` and `updated_at` on
    `SearchRuleGroupMeta` and `SearchRuleMeta`, and `created_at`, `updated_at` and
    `last_synced_at` on `StopwordSetMeta` and `SynonymSetMeta`. They reach the responses of the
    create, list, get and update operations for stopword sets, synonym sets, rule groups and
    rules, and of `moveSearchRule`. The old `@hey-api/transformers` plugin declared them `Date`,
    but no operation called its transformer, so the value at runtime was always the string the
    API sends. Code that called a `Date` method on one of these fields stops compiling; wrap the
    value in `new Date(...)` where you need one. No request body carries a `date-time`.
  - The inline enum types `Match`, `Placement`, `SplitJoinTokens`, `Status`, `SyncStatus` and
    `Type` are no longer exported, because the `exportInlineEnums` option does not exist in
    0.99. Their unions are unchanged and are now written inline at each use site. Replace a
    reference with the literal union, or derive it:
    `NonNullable<SearchRuleTrigger["match"]>`,
    `MoveSearchRuleRequest["data"]["attributes"]["placement"]`,
    `NonNullable<NonNullable<TypoTolerance>["split_join_tokens"]>`,
    `CatalogSearchJobAttributes["status"]`, `StopwordSetMeta["sync_status"]` and
    `SearchRuleType` (the old `Type`, `"catalog_search_rule"`).

  What is fixed:

  - `num_tokens_dropped` on `TextMatchInfo`, and so on every search hit's `text_match_info` in
    `postMultiSearch`, `multiSearchByCatalogRelease`, `searchByContext` and
    `searchByCatalogRelease`, is typed `number`, not `BigInt`. The `@hey-api/transformers`
    plugin declared `BigInt` for this `int64` field while nothing converted the value, so the
    declared type was wrong: the value at runtime was always a number.
  - The specification gives a job's `type` a default of `index`, which is not one of its job
    types. Generated as declared, the `/zod` declarations did not compile, so the package could
    not build its `/zod` types, and a job without a `type` was reported as carrying `index`. The
    bundle now removes any `default` that is not one of its schema's `enum` values, so the
    schema behind `reindexTenantReleases`' response reports a missing `type` as missing. The
    service always sends `type`, and the TypeScript types are unchanged.

  All 40 operations keep their names — `postMultiSearch`, `multiSearchByCatalogRelease`,
  `searchByContext`, `searchByCatalogRelease`, `reindexTenantReleases`, `listIndexableFields`,
  `createIndexableFields`, `deleteIndexableFields`, `getIndexableFields`,
  `updateIndexableFields`, `listSearchableFields`, `listIndexedFields`, `listSearchProfiles`,
  `createSearchProfile`, `deleteSearchProfile`, `getSearchProfile`, `updateSearchProfile`,
  `setDefaultSearchProfile`, `listStopwordSets`, `createStopwordSet`, `deleteStopwordSet`,
  `getStopwordSet`, `updateStopwordSet`, `listSynonymSets`, `createSynonymSet`,
  `deleteSynonymSet`, `getSynonymSet`, `updateSynonymSet`, `listSearchRuleGroups`,
  `createSearchRuleGroup`, `deleteSearchRuleGroup`, `getSearchRuleGroup`,
  `updateSearchRuleGroup`, `listSearchRules`, `createSearchRule`, `deleteSearchRule`,
  `getSearchRule`, `updateSearchRule`, `moveSearchRule` and `listSearchIndexes` — and their
  `Data` / `Response` / `Error` types. `ClientOptions`, the known base URL union, is new; apart
  from the changes listed above, nothing in the exported type surface is renamed or removed.

## 0.1.0

### Minor Changes

- 6f468c6a: Regenerate from the upstream `catalog_search` spec (spec version 26.0825.8081263, published 2026-08-25T09:27:34Z).

  Adds 481 exported symbols.

## 0.0.2

### Patch Changes

- 2d4d4100: Add standalone catalog-search SDK with typed access to the Elastic Path Catalog Search API
