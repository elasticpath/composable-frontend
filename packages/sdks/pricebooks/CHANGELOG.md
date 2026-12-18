# @epcc-sdk/sdks-pricebooks

## 0.7.0

### Minor Changes

- 4f8ef61c: Export `iterateRecords`, `iteratePages` and `ListReadError`, which read every page of a list. The package README has an example and the rule for reading past the offset limit.

### Patch Changes

- Updated dependencies [4f8ef61c]
  - @epcc-sdk/sdks-runtime@0.2.0

## 0.6.1

### Patch Changes

- be9719ef: Say that the `data.id` of a price book, price or price modifier update must match the ID in the path; pricebooks.svc returns 409 when it does not.

## 0.6.0

### Minor Changes

- 3c9d93f6: Type the price book import body. `importPricebook` takes the multipart form the service reads, a JSONL `file` and an optional `file_compression`, in place of `body?: never`, and its MCP tool takes the file as a `data:` URI.

## 0.5.1

### Patch Changes

- abade3e3: Rewrite the README: install, quick start, credentials, Zod schemas and MCP tools, checked against the package exports.
- Updated dependencies [abade3e3]
  - @epcc-sdk/sdks-runtime@0.1.1

## 0.5.0

### Minor Changes

- e003cd0a: The `/mcp` export now targets MCP SDK v2. Register its tools on an `McpServer` from `@modelcontextprotocol/server` with no adapter. The optional peer dependency is now `@modelcontextprotocol/server` `^2`, in place of `@modelcontextprotocol/sdk`.

  This is a breaking change for `/mcp` consumers:

  - `Tool`, `ToolConfig` and each handler use v2's types. `outputSchema` is a Standard Schema.
  - A handler takes v2's request context as its second argument and passes `ctx.mcpReq.signal` to the API call, so a cancelled MCP request aborts it. A wrapped handler passes `ctx` through as before.

  Tool names, descriptions, risk tiers and zod schemas do not change. MCP SDK v2 lists input schemas as JSON Schema 2020-12, so a schema shared within a tool's input is now listed under `$defs` in place of `definitions`. The main entry does not change.

## 0.4.1

### Patch Changes

- 69b99a4f: `@epcc-sdk/pricebooks/mcp`: a large schema that a tool's body uses in more than one place is now listed once, under `definitions`, and each place points to it with `$ref`. `pricebooks_update_product_price`'s input schema goes from 8,165 to 7,050 characters, and all the tools together from 29,545 to 27,297. The tools accept and reject the same arguments as before.

## 0.4.0

### Minor Changes

- 08493783: `@epcc-sdk/sdks-pricebooks` has a new `/mcp` export. It has one Model Context Protocol (MCP) tool factory for each of its 18 operations, such as `getPricebooksTool`, and `tools()`, which returns all 18. A factory returns the `name`, `config` and `handler` that `McpServer.registerTool` takes. Without a `client`, a tool uses the package's module level `client`, which has no credentials until you configure it. `@modelcontextprotocol/sdk` is an optional peer dependency. The main entry does not change.

## 0.3.0

### Minor Changes

- 349317cf: The `/zod` export now generates Zod 4 schemas, and each schema carries its description from the spec. `z.toJSONSchema()` includes those descriptions.

  The `zod` peer dependency moves from `^3.22.0` to `^4.0.0`. Upgrade `zod` to 4 and upgrade every `@epcc-sdk` package that has a `/zod` export at the same time. The packages cannot share one install of zod while their peer ranges are on different majors. The SDK functions and types do not change.

  Zod 4 validates `format: uuid` fields strictly. A value whose version or variant digits do not follow RFC 9562 now fails to parse, although Zod 3 accepted it. Validation errors use Zod 4's issue format. For example, a missing enum value is reported as `invalid_value` where Zod 3 reported `invalid_type`.

  `@epcc-sdk/sdks-nextjs` accepts `@epcc-sdk/sdks-shopper` 0.8 as a peer dependency, as well as 0.7.

## 0.2.0

### Minor Changes

- b1c89251: The `/zod` schemas parse `int64` values as `number`, the type the TypeScript types already use, instead of `bigint`. A value validated with the schema can now be passed straight to the operation or field that takes it.

  - `z.coerce.bigint()` becomes `z.number().int()` behind a step that turns a string into a number, so a query string value such as `"20"` still parses, to `20`.
  - The bounds the specification declares stay, as plain numbers. The 64-bit range of the format itself is no longer emitted, because a `number` cannot hold it.
  - No `BigInt(…)` is left in the generated schemas.

  The TypeScript types, the SDK functions and the exported names do not change.

  Breaking in practice, although the version is a minor:

  - `.parse()` returns a `number` where it returned a `bigint` for `zTierPrice`, `zAmount`, `zLimit`, `zOffset`, `zGetPricebooksQuery`, `zGetProductPricesQuery`, `zGetPricesQuery` and `zGetPriceModifiersQuery`, and for the schemas built from them. Code that compared the result with a `bigint` literal such as `20n`, or did `bigint` arithmetic on it, needs to use numbers.
  - Responses are affected too: `.parse()` of a response now returns `number` for price `amount` values and a price tier's `minimum_quantity`.
  - Only strings are converted. A boolean is rejected, where `z.coerce.bigint()` turned `true` into `1n` and `false` into `0n`. `null` on a required field is still rejected.
  - `z.input` of the affected schemas is now `unknown`, because `z.preprocess` in Zod v3 types its input that way.

## 0.1.2

### Patch Changes

- 371ab12e: Regenerate from the upstream `pricebooks` spec (spec version 26.0918.8183083, published 2026-09-18T09:40:08Z).

## 0.1.1

### Patch Changes

- 05ed5076: Regenerate from the upstream `pricebooks` spec (spec version 26.0911.8151789, published 2026-09-11T08:14:14Z).

## 0.1.0

### Minor Changes

- c9196a1e: Regenerate the pricebooks SDK with `@hey-api/openapi-ts` 0.99.0 (previously 0.61.2).

  - The fetch client is now vendored into the package (`client/`, `core/`), so
    `@hey-api/client-fetch` is no longer a runtime dependency. `createClient`,
    `createConfig`, the shared `client` instance and the `Client`, `Config`,
    `CreateClientConfig`, `RequestOptions` and `RequestResult` types are exported
    from the package root. `Client` is now a concrete type with no type
    parameters, so a consumer who wrote `Client<...>` with explicit type arguments
    must drop them.
  - The shared `client` instance now carries a default base URL,
    `https://euwest.api.elasticpath.com`, taken from the server list in the
    specification. It previously had none, so a request went to a relative URL and
    a same-origin proxy could pick it up. A consumer who does not want this default
    must pass `baseUrl` explicitly, through `createPricebooksClient`,
    `createClient`, `client.setConfig` or the `baseUrl` option on a single
    operation.
  - `CreateClientConfig` is now re-exported from the generated client rather than
    the vendored generic one. The generated declaration defaults its type
    parameter to this specification's `ClientOptions`, so it matches the type the
    package's own client is built with. The values a consumer can pass do not
    change, because that union ends in `(string & {})` and still accepts any
    string.
  - Timestamp fields are typed as `string` and `int64` fields (including
    `page[limit]`, `page[offset]` and `amount`) as `number`, matching the values
    the API actually returns. The `@hey-api/transformers` plugin is no longer
    enabled.
  - Generated Zod schemas (zod v3 syntax) are available from the new
    `@epcc-sdk/sdks-pricebooks/zod` subpath. `zod` is an optional peer
    dependency; the root entry does not import it.
  - Inline enum types `Include`, `ModifierType` and `Type` are no longer exported
    (the `exportInlineEnums` option does not exist in 0.99).

- c9196a1e: Add `createPricebooksClient`, a bound convenience factory over
  `@epcc-sdk/sdks-runtime`. Install one package, call one function, and get a
  client with a caching token source, the `auth` hook and a `fetch` that refreshes
  and replays once on a 401 and backs off on a 429, a 408, and on a 5xx or a
  transport failure where a replay cannot duplicate work.

  ```ts
  const client = createPricebooksClient({
    baseUrl: "https://euwest.api.elasticpath.com",
    clientId: process.env.EPCC_CLIENT_ID!,
    clientSecret: process.env.EPCC_CLIENT_SECRET!,
  })
  ```

  Credentials are resolved from `source`, `provider`, `token`, `clientId` plus
  `clientSecret`, or `clientId` alone for the implicit grant. `retry`, `storage`,
  `leewaySeconds`, `fetch` and `config` tune the rest; `config` is merged last, so
  anything the factory chose can be overridden.

  The runtime helpers are re-exported from the package root, so a consumer who
  needs to reach into the stack — to register interceptors, to own the token
  source, or to put a transport underneath, as the Elastic Path MCP server does —
  still installs only `@epcc-sdk/sdks-pricebooks`. The README now leads with the
  one-call version and shows the manual composition after it.

  `@epcc-sdk/sdks-runtime` is a new runtime dependency. It depends on
  `@epcc-sdk/authentication`, which it uses to call the token endpoint, and that
  package has no dependencies of its own. Installing this package therefore adds
  two packages to a dependency tree.

### Patch Changes

- Updated dependencies [11cd5605]
  - @epcc-sdk/sdks-runtime@0.1.0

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

- ecc6c3e: Add files and price book sdks
