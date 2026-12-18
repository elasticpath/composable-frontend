# @epcc-sdk/promotions-standard

## 0.5.0

### Minor Changes

- 4f8ef61c: Export `iterateRecords`, `iteratePages` and `ListReadError`, which read every page of a list. The package README has an example and the rule for reading past the offset limit.

### Patch Changes

- Updated dependencies [4f8ef61c]
  - @epcc-sdk/sdks-runtime@0.2.0

## 0.4.2

### Patch Changes

- dbbfb464: Regenerate from the upstream `promotions-standard` spec (spec version 26.1030.8414225, published 2026-10-30T23:50:05Z).

## 0.4.1

### Patch Changes

- abade3e3: Rewrite the README: install, quick start, credentials, Zod schemas and MCP tools, checked against the package exports.
- Updated dependencies [abade3e3]
  - @epcc-sdk/sdks-runtime@0.1.1

## 0.4.0

### Minor Changes

- e003cd0a: The `/mcp` export now targets MCP SDK v2. Register its tools on an `McpServer` from `@modelcontextprotocol/server` with no adapter. The optional peer dependency is now `@modelcontextprotocol/server` `^2`, in place of `@modelcontextprotocol/sdk`.

  This is a breaking change for `/mcp` consumers:

  - `Tool`, `ToolConfig` and each handler use v2's types. `outputSchema` is a Standard Schema.
  - A handler takes v2's request context as its second argument and passes `ctx.mcpReq.signal` to the API call, so a cancelled MCP request aborts it. A wrapped handler passes `ctx` through as before.

  Tool names, descriptions, risk tiers and zod schemas do not change. MCP SDK v2 lists input schemas as JSON Schema 2020-12, so a schema shared within a tool's input is now listed under `$defs` in place of `definitions`. The main entry does not change.

## 0.3.1

### Patch Changes

- 69b99a4f: `@epcc-sdk/promotions-standard/mcp`: a large schema that a tool's body uses in more than one place is now listed once, under `definitions`, and each place points to it with `$ref`. `promotions_standard_update_a_promotion`'s input schema goes from 45,544 to 20,427 characters, and all the tools together from 97,077 to 48,776. The tools accept and reject the same arguments as before.

## 0.3.0

### Minor Changes

- 02ec61ac: `@epcc-sdk/promotions-standard` has a new `/mcp` export. It has one Model Context Protocol (MCP) tool factory for each of its 14 operations, such as `getAllPromotionsTool`, and `tools()`, which returns all 14. A factory returns the `name`, `config` and `handler` that `McpServer.registerTool` takes. Without a `client`, a tool uses the package's module level `client`, which has no credentials until you configure it. `@modelcontextprotocol/sdk` is an optional peer dependency. The main entry does not change.

  The body of `createPromotionCodes` is now typed as `{ data: { type, codes } }`, which is what the service reads. The spec showed the codes unwrapped, where the service does not read them.

## 0.2.0

### Minor Changes

- 349317cf: The `/zod` export now generates Zod 4 schemas, and each schema carries its description from the spec. `z.toJSONSchema()` includes those descriptions.

  The `zod` peer dependency moves from `^3.22.0` to `^4.0.0`. Upgrade `zod` to 4 and upgrade every `@epcc-sdk` package that has a `/zod` export at the same time. The packages cannot share one install of zod while their peer ranges are on different majors. The SDK functions and types do not change.

  Zod 4 validates `format: uuid` fields strictly. A value whose version or variant digits do not follow RFC 9562 now fails to parse, although Zod 3 accepted it. Validation errors use Zod 4's issue format. For example, a missing enum value is reported as `invalid_value` where Zod 3 reported `invalid_type`.

  `@epcc-sdk/sdks-nextjs` accepts `@epcc-sdk/sdks-shopper` 0.8 as a peer dependency, as well as 0.7.

## 0.1.0

### Minor Changes

- da9b30ac: Regenerate the promotions standard SDK with `@hey-api/openapi-ts` 0.99.0 (previously 0.61.2),
  add `createPromotionsStandardClient`, and publish the Zod schemas.

  The package now generates from a `promotions-standard-standalone@v1` bundle: the published
  specification, unchanged in this repository, plus four corrections in
  `specs/overrides/promotions_standard_service_corrections.yaml` where it disagrees with the
  service. Each is listed below.

  What is new:

  - `createPromotionsStandardClient` binds the generated `createClient` and `createConfig` to
    `@epcc-sdk/sdks-runtime`, so one install and one call give you a client with a caching
    token source, the `auth` hook and a `fetch` that refreshes and replays once on a 401 and
    backs off on a 429 or a 408, and on a 500, 502, 503, 504 or a transport failure where a
    replay cannot duplicate work.

    ```ts
    const client = createPromotionsStandardClient({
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

  - Zod schemas for every request body, path and response are generated and exposed on the
    `@epcc-sdk/promotions-standard/zod` subpath. `zod` is an optional peer dependency (3.x)
    and the root entry never imports it.

  Breaking in practice, although the version is a minor:

  - The `@hey-api/client-fetch` dependency is gone. The fetch client is vendored into
    `src/client/{client,core}`, and the root entry exports `createClient`, `createConfig`,
    the shared `client` instance and the `Client`, `Config`, `CreateClientConfig`,
    `RequestOptions` and `RequestResult` types. Import those from this package instead of
    from `@hey-api/client-fetch`, which is deprecated.
  - The shared `client` instance now carries a default base URL of
    `https://euwest.api.elasticpath.com`; before, it had none. The specification lists US
    East first, so the region is chosen in the generator config instead; every other package
    on this generator already defaults to EU West, and a consumer installing two of them and
    configuring neither would otherwise talk to two regions with no warning and no type
    error.
  - The two `date-time` fields, `meta.timestamps.created_at` and `meta.timestamps.updated_at`
    on `PromotionJob`, are typed `string`, not `Date`. They reach you through the responses of
    `getV2PromotionsByPromotionIdJobs`, `postV2PromotionsByPromotionIdJobs` and
    `postV2PromotionsByPromotionIdJobsByJobIdCancel`. The old `@hey-api/transformers` plugin
    declared them `Date`, but no operation called its transformer, so the value at runtime
    was always the string the API sends. Code that called a `Date` method on one of these
    fields stops compiling; wrap the value in `new Date(...)` where you need one.
  - Request bodies drop the specification's read-only fields. `createAPromotion` takes
    `{ data: DataPromotionObjectWritable }`, which has no `id`: the service assigns it, and a
    body that sets `id` stops compiling. `DataPromotionObjectWritable` and the nine other
    `*Writable` types (`DataBasePromotionsWritable` and one per promotion type) are new.
  - `updateAPromotion` takes `{ data: DataPromotionObjectWritable & { id: string } }`
    (`DataUpdatePromotionRequestWritable`), not the bare promotion. The service reads the body
    as `data` and returns 400 unless `data.id` matches `promotionID`, so the old body type
    could not describe a request the service accepts. `DataUpdatePromotionRequest` and
    `DataUpdatePromotionRequestWritable` are new.
  - `postV2PromotionsByPromotionIdJobs` takes `{ data: { type, job_type, name, parameters } }`
    (`PromotionJobRequest`, over the new `DataPromotionJobRequest`), not the bare job. The
    service reads the body as `data` and returns 422 without it, so the old body type could not
    describe a request the service accepts.
  - Checking `promotion_type` no longer narrows a `DataPromotionObject` to one promotion type.
    The old types intersected each variant with its own `promotion_type` literal; 0.99 writes
    the union of the variants, each of which declares every promotion type, so after the
    check `schema` is still the union of every variant's schema. Cast to the variant, for
    example `DataXForYDiscountPromotion`, where you relied on the narrowing.
  - The inline enum types `PromotionType`, `JobType` and `ConsumeUnit` are no longer
    exported, because the `exportInlineEnums` option does not exist in 0.99. Their unions are
    unchanged and are now written inline at each use site. Replace a reference with the
    literal union, or derive it: `DataBasePromotions["promotion_type"]`,
    `NonNullable<PostV2PromotionsByPromotionIdJobsData["body"]["data"]["job_type"]>` and
    `NonNullable<NonNullable<PostV2PromotionsByPromotionIdJobsData["body"]["data"]["parameters"]>["consume_unit"]>`.

  What is fixed:

  - `min_cart_value` is typed `Array<DataPromotionsSchemaCurrenciesAmountAndCurrency>`, an
    array of `{ amount: number; currency: string }`, on every promotion type. The
    specification declares a free-form object, while the service reads and writes the array
    its description gives. The old type was `{ [key: string]: unknown }`; code that read it as
    an object keyed by currency must look the currency up in the array instead. Without the
    correction the field would have gone altogether: 0.99 drops a free-form object property
    from a schema that also has a read-only property.
  - The `Authorization` header parameter is optional. The specification declares it required
    on every operation, on top of its bearer security scheme, so the old types made every call
    pass `headers: { Authorization }`. Leave it out: a client from
    `createPromotionsStandardClient` sends a header it is given as it is, with no token of its
    own and no replay after a 401.

  All 14 operations keep their names — `getAllPromotions`, `createAPromotion`,
  `deleteAPromotion`, `getAPromotion`, `updateAPromotion`, `getAPromotionHistory`,
  `deleteMultiplePromotionCodes`, `getPromotionCodes`, `createPromotionCodes`,
  `deleteAPromotionCode`, `getV2PromotionsByPromotionIdJobs`,
  `postV2PromotionsByPromotionIdJobs`, `postV2PromotionsByPromotionIdJobsByJobIdCancel` and
  `getV2PromotionsByPromotionIdJobsByJobIdFile` — and their `Data` / `Response` / `Error`
  types. The four jobs operations take their names from their paths, because the
  specification gives them no `operationId`. `ClientOptions`, the known base URL union, is new;
  apart from the changes listed above, nothing in the exported type surface is renamed or
  removed. The old types declared no `BigInt`.

## 0.0.3

### Patch Changes

- 083ca948: Regenerate from the upstream `promotions-standard` spec (spec version 26.0504.7552059, published 2026-05-04T17:39:21Z).

## 0.0.2

### Patch Changes

- b383b5c: Converted SDK packages to use tsup for dual ESM and CommonJS output formats. These changes allow for better compatibility with both ESM and CommonJS environments.

  Key changes:

  - Added tsup build configuration for all SDK packages
  - Updated package.json files to use proper ESM and CommonJS paths
  - Added `type: "module"` to specify ESM as the default format
  - Configured package exports to support both import and require
  - Fixed type exports using `export type` to support isolation mode
  - Added test files for both ESM and CommonJS consumption

## 0.0.1

### Patch Changes

- e5fbcf1: Release missing sdks
