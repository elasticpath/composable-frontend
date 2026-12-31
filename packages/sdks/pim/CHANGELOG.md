# @epcc-sdk/sdks-pxm

## 0.10.0

### Minor Changes

- 8df93341: Regenerate from the upstream `pim` spec (spec version 26.1231.8773299, published 2026-12-31T10:56:48Z).

  **Breaking.** Removes 1 exported symbol:

  - `pim: MultiLinksCr`

## 0.9.0

### Minor Changes

- 4f8ef61c: Export `iterateRecords`, `iteratePages` and `ListReadError`, which read every page of a list. The package README has an example and the rule for reading past the offset limit.

### Patch Changes

- Updated dependencies [4f8ef61c]
  - @epcc-sdk/sdks-runtime@0.2.0

## 0.8.0

### Minor Changes

- 3c9d93f6: Page the jobs list with `page[offset]` and `page[limit]`, default a hierarchy update's `type` to `hierarchy`, and correct the product nodes tool description: a draft product can have nodes.

## 0.7.1

### Patch Changes

- abade3e3: Rewrite the README: install, quick start, credentials, Zod schemas and MCP tools, checked against the package exports.
- Updated dependencies [abade3e3]
  - @epcc-sdk/sdks-runtime@0.1.1

## 0.7.0

### Minor Changes

- e003cd0a: The `/mcp` export now targets MCP SDK v2. Register its tools on an `McpServer` from `@modelcontextprotocol/server` with no adapter. The optional peer dependency is now `@modelcontextprotocol/server` `^2`, in place of `@modelcontextprotocol/sdk`.

  This is a breaking change for `/mcp` consumers:

  - `Tool`, `ToolConfig` and each handler use v2's types. `outputSchema` is a Standard Schema.
  - A handler takes v2's request context as its second argument and passes `ctx.mcpReq.signal` to the API call, so a cancelled MCP request aborts it. A wrapped handler passes `ctx` through as before.

  Tool names, descriptions, risk tiers and zod schemas do not change. MCP SDK v2 lists input schemas as JSON Schema 2020-12, so a schema shared within a tool's input is now listed under `$defs` in place of `definitions`. The main entry does not change.

## 0.6.0

### Minor Changes

- 018eda8b: `@epcc-sdk/sdks-pxm` has a new `/mcp` export. It has one Model Context Protocol (MCP) tool factory for each of its 83 operations, such as `getAllProductsTool`, and `tools()`, which returns all 83. `importProductsTool` uploads a CSV file sent as a `data:` URI of at most 50 MiB. A factory returns the `name`, `config` and `handler` that `McpServer.registerTool` takes. Without a `client`, a tool uses the package's module level `client`, which has no credentials until you configure it. `@modelcontextprotocol/sdk` is an optional peer dependency. The main entry does not change.

## 0.5.0

### Minor Changes

- 349317cf: The `/zod` export now generates Zod 4 schemas, and each schema carries its description from the spec. `z.toJSONSchema()` includes those descriptions.

  The `zod` peer dependency moves from `^3.22.0` to `^4.0.0`. Upgrade `zod` to 4 and upgrade every `@epcc-sdk` package that has a `/zod` export at the same time. The packages cannot share one install of zod while their peer ranges are on different majors. The SDK functions and types do not change.

  Zod 4 validates `format: uuid` fields strictly. A value whose version or variant digits do not follow RFC 9562 now fails to parse, although Zod 3 accepted it. Validation errors use Zod 4's issue format. For example, a missing enum value is reported as `invalid_value` where Zod 3 reported `invalid_type`.

  `@epcc-sdk/sdks-nextjs` accepts `@epcc-sdk/sdks-shopper` 0.8 as a peer dependency, as well as 0.7.

## 0.4.0

### Minor Changes

- b1c89251: The `/zod` schemas parse `int64` values as `number`, the type the TypeScript types already use, instead of `bigint`. A page offset or limit validated with the schema can now be passed straight to the operation that takes it.

  - `z.coerce.bigint()` becomes `z.number().int()` behind a step that turns a string into a number, so a query string value such as `"20"` still parses, to `20`.
  - The bounds the specification declares stay, as plain numbers: `zPageOffset` and `zPageLimit` still accept 0 to 10000 and reject `-1`, `10001`, `1.5`, `"abc"` and `null`.
  - No `BigInt(…)` is left in the generated schemas.

  The TypeScript types, the SDK functions and the exported names do not change.

  Breaking in practice, although the version is a minor:

  - `.parse()` returns a `number` where it returned a `bigint` for `zPageOffset`, `zPageLimit`, and the `page[offset]` and `page[limit]` fields of `zGetAllProductsQuery`, `zGetProductsNodesQuery`, `zListAttachedCustomRelationshipQuery`, `zGetRelatedProductIdsOfAProductIdQuery`, `zGetRelatedProductsOfAProductIdQuery`, `zGetAllVariationsQuery`, `zGetAllVariationOptionsQuery`, `zGetAllModifiersQuery`, `zGetHierarchyQuery`, `zGetAllNodesQuery`, `zGetAllNodesInHierarchyQuery`, `zGetAllChildrenQuery`, `zGetAllNodeChildrenQuery`, `zGetNodeProductsQuery` and `zGetCustomRelationshipsQuery`. Code that compared the result with a `bigint` literal such as `20n`, or did `bigint` arithmetic on it, needs to use numbers.
  - Only strings are converted. A boolean is rejected, where `z.coerce.bigint()` turned `true` into `1n` and `false` into `0n`.
  - `z.input` of the affected schemas is now `unknown`, because `z.preprocess` in Zod v3 types its input that way.

## 0.3.0

### Minor Changes

- 932584b6: Regenerate from the upstream `pim` spec (spec version 26.0924.8211771, published 2026-09-24T10:27:11Z).

  Adds 7 exported symbols.

## 0.2.0

### Minor Changes

- dad4d32a: Regenerate the Product Experience Manager SDK with `@hey-api/openapi-ts` 0.99.0 (previously
  0.61.2), add `createPxmClient`, and publish the Zod schemas. The package still generates
  straight from the checked-in specification, which is unchanged.

  What is new:

  - `createPxmClient` binds the generated `createClient` and `createConfig` to
    `@epcc-sdk/sdks-runtime`, so one install and one call give you a client with a caching
    token source, the `auth` hook and a `fetch` that refreshes and replays once on a 401 and
    backs off on a 429 or a 408, and on a 500, 502, 503, 504 or a transport failure where a
    replay cannot duplicate work.

    ```ts
    const client = createPxmClient({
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
    the `@epcc-sdk/sdks-pxm/zod` subpath. `zod` is an optional peer dependency (3.x) and the
    root entry never imports it. The schemas coerce the `page[offset]` and `page[limit]` query
    parameters listed under "What is fixed" to `bigint` (`z.coerce.bigint()`, bounded to 0
    through 10000), as the zod plugin does for every `int64`, so a parsed query carries
    `bigint` where the TypeScript types say `number`.

  Breaking in practice, although the version is a minor:

  - The `@hey-api/client-fetch` dependency is gone. The fetch client is vendored into
    `src/client/{client,core}`, and the root entry exports `createClient`, `createConfig`,
    the shared `client` instance and the `Client`, `Config`, `CreateClientConfig`,
    `RequestOptions` and `RequestResult` types. Import those from this package instead of
    from `@hey-api/client-fetch`, which is deprecated.
  - The shared `client` instance now carries a default base URL of
    `https://euwest.api.elasticpath.com`; before, it had none. The specification already
    lists EU West first; the region is set in the generator config as well, so a refresh
    that reorders the servers cannot change it. The base URL is the host: every path in this
    API starts with `/pcm/`.
  - The 32 `date-time` fields are typed `string`, not `Date`. By resource, with the operations
    whose responses carry them:

    - Jobs: `started_at`, `completed_at`, `created_at` and `updated_at` on
      `Job["attributes"]`, in `getAllJobs`, `getJob`, `cancelJob`, `importProducts`,
      `exportProducts`, `buildChildProducts` and `duplicateHierarchy`.
    - Products: `created_at` and `updated_at` on `ProductResponse["meta"]`, in
      `createProduct`, `getAllProducts`, `getProduct`, `updateProduct`, `getChildProducts`,
      `getNodeProducts` and `getRelatedProductsOfAProductId`.
    - Product associations: `created_at` and `updated_at` in
      `ProductAssociationResponse["meta"]["timestamps"]`, in `productAssociationId`.
    - Files: `created_at` on each file's `meta` in `FileResponse`, in
      `getProductFileRelationships`.
    - Variations: `created_at` and `updated_at` on each variation's `meta` in
      `MultiVariations` and `CreatedVariation`, and on each option under `meta.options` in
      `MultiVariations` and `SingleVariation`; `created_at` on each variation's `meta` in
      `VariationsResponse`. They reach `createVariation`, `getAllVariations`, `getVariation`,
      `updateVariation` and `getProductVariationRelationships`.
    - Variation options: `created_at` and `updated_at` on each option's `meta` in
      `MultiOptions`, `CreatedOption` and `SingleOption`, in `createVariationOption`,
      `getAllVariationOptions`, `getVariationOption` and `updateVariationOption`.
    - Hierarchies: `created_at` and `updated_at` on `Hierarchy["meta"]`, in
      `createHierarchy`, `getHierarchy`, `getHierarchyChild`, `updateHierarchy`,
      `createHierarchyChildRelationships` and `getAllNodes`.
    - Nodes: `created_at` and `updated_at` on `Node["meta"]`, in `createNode`,
      `getHierarchyNode`, `updateNode`, `getAllNodesInHierarchy`, `getAllNodes`,
      `getAllChildren`, `getAllNodeChildren`, `createNodeChildRelationships`,
      `createNodeProductRelationship`, `deleteNodeProductRelationships` and
      `getProductsNodes`.
    - Tags: `created_at` and `updated_at` on `Tag["meta"]`, in `getAllProductTags` and
      `getProductTag`.
    - Custom relationships: `created_at` and `updated_at` in
      `CustomRelationship["meta"]["timestamps"]`, in `createCustomRelationship`,
      `getCustomRelationships`, `getCustomRelationship`, `updateCustomRelationship`,
      `attachCustomRelationships` and `listAttachedCustomRelationship`.

    That is 49 operations. The old `@hey-api/transformers` plugin declared these fields
    `Date`, but no operation called its transformer, so the value at runtime was always the
    string the API sends. Code that called a `Date` method on one of these fields stops
    compiling; wrap the value in `new Date(...)` where you need one. No request body carries
    a `date-time`.

  - `_Error` is renamed to `Error`. Rename the import; the shape is unchanged.
  - The inline enum types `CommodityType`, `Default`, `Locale`, `Owner`, `Status` and `Type`
    are no longer exported, because the `exportInlineEnums` option does not exist in 0.99.
    Their unions are unchanged and are now written inline at each use site. Replace a
    reference with the literal union, or derive it:
    `NonNullable<ProductAttributes["commodity_type"]>`,
    `NonNullable<ProductBuildRules["default"]>`,
    `NonNullable<NonNullable<ImportProductsData["query"]>["locale"]>`,
    `NonNullable<NonNullable<ProductResponse["meta"]>["owner"]>`,
    `Job["attributes"]["status"]` and `Job["type"]` (the old `Type`, `"pim-job"`).
  - The items of `getAllNodes`' response (`NodesOrHierarchies["data"]`) are written
    `Node | Hierarchy` instead of each variant intersected with its discriminator literal.
    `Node` and `Hierarchy` each declare their own `type` literal, so a check on `type` still
    narrows to the variant; nothing changes at a call site.

  What is fixed:

  - The 32 `int64` fields are typed `number`, not `BigInt`: `PageOffset`, `PageLimit`, and the
    `page[offset]` and `page[limit]` query parameters of the 15 list operations that take them
    (`getAllProducts`, `getProductsNodes`, `listAttachedCustomRelationship`,
    `getRelatedProductIdsOfAProductId`, `getRelatedProductsOfAProductId`, `getAllVariations`,
    `getAllVariationOptions`, `getAllModifiers`, `getHierarchy`, `getAllNodes`,
    `getAllNodesInHierarchy`, `getAllChildren`, `getAllNodeChildren`, `getNodeProducts` and
    `getCustomRelationships`). The old `transformers.gen.ts` declared them `BigInt`, but no
    operation called it, so the values at runtime were always numbers and the declared types
    were wrong. A caller that passed a `bigint` such as `10n` must pass a `number`.

  All 82 operations keep their names and their `Data` / `Response` / `Error` types.
  `ClientOptions`, the known base URL union, is new; apart from the changes listed above,
  nothing in the exported type surface is renamed or removed, no property is dropped, and no
  property gains a `readonly` modifier: the specification marks nothing `readOnly`, so the
  generator's read/write split produces no `*Writable` types here.

## 0.1.1

### Patch Changes

- 4cbd8efe: Regenerate from the upstream `pim` spec (spec version 26.0704.7853188, published 2026-07-04T10:11:15Z).

## 0.1.0

### Minor Changes

- a363b78d: Add support for shopper and admin attributes, bundle quantity configuration, and selective column export on products.

  - New `ShopperAttributes` and `AdminAttributes` types (string→string maps, max 100 keys) on products, hierarchies and nodes. `shopper_attributes` are catalog-visible; `admin_attributes` are admin-only.
  - Product list/export endpoints now accept filters using `eq(shopper_attributes.<key>,…)` and `eq(admin_attributes.<key>,…)`.
  - Product import (CSV) supports `shopper_attributes.<key>` / `admin_attributes.<key>` columns, partial updates, and the `__REMOVE_ATTRIBUTE__` sentinel for deleting a key.
  - Product export request body supports `data.attributes.columns.include` to cherry-pick exported columns (including wildcards like `admin_attributes.*`).
  - Bundle component options now expose per-option `min` / `max` to configure shopper-selectable quantities.
  - Multi-product responses now include a `links` object (typed via the new `multi_links` schema).

## 0.0.6

### Patch Changes

- b383b5c: Converted SDK packages to use tsup for dual ESM and CommonJS output formats. These changes allow for better compatibility with both ESM and CommonJS environments.

  Key changes:

  - Added tsup build configuration for all SDK packages
  - Updated package.json files to use proper ESM and CommonJS paths
  - Added `type: "module"` to specify ESM as the default format
  - Configured package exports to support both import and require
  - Fixed type exports using `export type` to support isolation mode
  - Added test files for both ESM and CommonJS consumption

## 0.0.5

### Patch Changes

- 5c8d75a: Update to latest pxm spec

## 0.0.4

### Patch Changes

- 1c3586d: Remove version from README

## 0.0.3

### Patch Changes

- 6324423: Add README sdks

## 0.0.2

### Patch Changes

- 0496e87: init release of next gen sdks
