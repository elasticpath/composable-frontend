# @epcc-sdk/sdks-pxm

A TypeScript client for the Elastic Path Product Experience Manager (PXM) API. The functions, types and Zod schemas are generated from the OpenAPI spec of the API.

## Installation

```bash
npm install @epcc-sdk/sdks-pxm
```

## Quick start

```ts
import { createPxmClient, getAllProducts } from "@epcc-sdk/sdks-pxm"

const client = createPxmClient({
  baseUrl: "https://euwest.api.elasticpath.com",
  clientId: process.env.EPCC_CLIENT_ID!,
  clientSecret: process.env.EPCC_CLIENT_SECRET!,
})

const { data, error } = await getAllProducts({ client })
```

The client gets an access token and adds it to each request. It gets a new token before the token expires. After a 401 response, it gets a new token and sends the request one more time. After a 408 or 429 response, or after some server and network errors, it waits and sends the request again.

Pass the client to each operation. The package also exports a `client` that has no credentials. If you call an operation without `{ client }`, it uses that client and the API returns a 401 response.

A failed request does not throw. The operation returns the error in `error`. To make operations throw, add `config: { throwOnError: true }` to the factory options.

## Base URL

Set `baseUrl` to the API host of your region, with no path. Each operation adds its own path.

## Credentials

| Option                        | Grant type                                                                               |
| ----------------------------- | ---------------------------------------------------------------------------------------- |
| `clientId` and `clientSecret` | Client credentials. Use it only on a server, because it contains a secret.               |
| `clientId`                    | Implicit. You can use it in a browser.                                                   |
| `token`                       | A token that you got yourself. The client cannot replace it, so a 401 response is final. |
| `provider`                    | Your own `TokenProvider` function.                                                       |
| `source`                      | A `TokenSource` that you keep, for example to clear the token when a user signs out.     |

These options change the default behavior:

| Option          | What it does                                                                                                                                |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `storage`       | Where the client keeps the token. The default is `memoryStorage`. `localStorageAdapter` keeps the token across page loads and browser tabs. |
| `leewaySeconds` | How many seconds before expiry the client gets a new token.                                                                                 |
| `retry`         | The options of `createRetryFetch`. Set it to `false` to stop the retries.                                                                   |
| `fetch`         | The `fetch` function that the client uses for all requests, including token requests.                                                       |
| `config`        | Client configuration, for example `headers`. It overrides the values that the factory sets.                                                 |

## Import products

`importProducts` sends a CSV file in a multipart request. Give the file as a `File` in `body.file`. The API runs the import as a job, and the response gives the job.

```ts
import { readFile } from "node:fs/promises"
import { importProducts } from "@epcc-sdk/sdks-pxm"

const file = new File([await readFile("products.csv")], "products.csv", {
  type: "text/csv",
})

const { data, error } = await importProducts({ client, body: { file } })
```

In a browser, use the `File` from an `<input type="file">` element. In Node, `File` is global in version 20 and later. To read dates in the file with the conventions of a locale, set `query.locale`, for example `en-GB`.

## Read a whole list

A list operation returns one page of records. `iterateRecords` reads all the pages and gives one record at a time. The first argument is the list operation. The second argument is its options.

```ts
import { getAllProducts, iterateRecords } from "@epcc-sdk/sdks-pxm"

for await (const product of iterateRecords(getAllProducts, { client })) {
  console.log(product.id, product.attributes?.name)
}
```

`iteratePages` gives one response body at a time. Use it when you need `included`.

```ts
import { getAllProducts, iteratePages } from "@epcc-sdk/sdks-pxm"

for await (const page of iteratePages(getAllProducts, {
  client,
  query: { include: ["main_image"] },
})) {
  console.log(page.data.length, page.included?.main_images)
}
```

- Each page is requested when the loop gets to it. `break` stops the requests.
- `page[limit]` is 100 by default and `page[offset]` is 0 by default. To change them, set them in `query`. A `page[limit]` below 1 throws a `RangeError`.
- TypeScript reports an error for an operation that has no `page[offset]` parameter or that does not return a list. For example, `getJob` has no `page[offset]` parameter.
- `throwOnError` is not an option of these functions. A failed read always throws.

If a page cannot be read, the loop throws a `ListReadError`. The records that you already received are correct, but the list is not complete. The error has these properties:

| Property | Value                                                  |
| -------- | ------------------------------------------------------ |
| `reason` | `request_failed`, `offset_limit` or `incomplete`       |
| `status` | The response status, or `0` if there was no response   |
| `body`   | The response body, for example the `errors` of the API |
| `offset` | The `page[offset]` of the page that failed             |
| `filter` | The `filter` of the page that failed                   |
| `cause`  | The original error, for example a network error        |

If `reason` is `request_failed`, you can start a new read from the page that failed. Set `page[offset]` in `query` to the value from the error. If the operation has a `filter` parameter, set `filter` to the value from the error too.

If `reason` is `incomplete`, the list ended below the total that the API reports as exact. Read the list again from the start. A new read from `offset` can end without an error and miss the same records.

### Read past the offset limit

The API refuses a `page[offset]` above a limit with a 400 response. The limit is a setting of the store, and the default is 10,000. The API does not document a `sort` by `id` or `created_at` for the lists of this package. If a list has more records than the limit, the loop throws a `ListReadError` with `reason` set to `offset_limit`. The records that the loop gave before the error are correct. If the list has a `filter` parameter, set a `filter` that makes each read shorter, and read the parts one after the other. A list with no `filter` parameter cannot be read past the limit.

If a record is added or deleted during the read, the loop can repeat or miss a record.

## Make the client yourself

The package exports the parts that the factory uses. Use them when you need your own token source or your own `fetch`.

```ts
import {
  clientCredentialsProvider,
  createAuthCallback,
  createAuthenticatedFetch,
  createClient,
  createConfig,
  createRetryFetch,
  createTokenSource,
} from "@epcc-sdk/sdks-pxm"

const source = createTokenSource(
  clientCredentialsProvider({
    baseUrl: "https://euwest.api.elasticpath.com",
    clientId: process.env.EPCC_CLIENT_ID!,
    clientSecret: process.env.EPCC_CLIENT_SECRET!,
  }),
)

const client = createClient(
  createConfig({
    baseUrl: "https://euwest.api.elasticpath.com",
    auth: createAuthCallback(source),
    fetch: createRetryFetch({ fetch: createAuthenticatedFetch(source) }),
  }),
)
```

1. Make both wrappers from the same `source`. `createAuthenticatedFetch` replaces only a token that came from its own source.
2. Put `createAuthenticatedFetch` inside `createRetryFetch`. In the other order, each retry sends the expired token again.

Do not add the token with a request interceptor. An interceptor cannot see the response, so it cannot get a new token after a 401 response.

## Zod schemas

The `./zod` export has a Zod schema for each request and response. `zod` 4 is an optional peer dependency, so the main export does not import it.

```ts
import { zGetAllProductsResponse } from "@epcc-sdk/sdks-pxm/zod"

const result = zGetAllProductsResponse.safeParse(data)
```

A field that the spec gives as `int64` is a `number` in the types and in the schemas.

## MCP tools

The `./mcp` export has one Model Context Protocol (MCP) tool for each operation, for MCP SDK v2. You need `zod` 4 and `@modelcontextprotocol/server` 2 only for this export.

```ts
import { McpServer } from "@modelcontextprotocol/server"
import { tools } from "@epcc-sdk/sdks-pxm/mcp"

const server = new McpServer({ name: "pim", version: "1.0.0" })

for (const tool of tools({ client })) {
  server.registerTool(tool.name, tool.config, tool.handler)
}
```

- Each tool sends its requests with the client that you give it. To send a header with each request, such as `EP-Store-Id`, set it in `config.headers` of the client.
- For one tool, use its factory. The name of the factory is the operation name with `Tool` added, for example `getAllProductsTool`.
- The name of a tool is `pim_` and the operation name in snake case, for example `pim_get_all_products`.
- The arguments of a tool are in `path`, `query`, `headers` and `body`. The `Authorization` header comes from the client.
- `tool.config._meta["com.elasticpath/operation"].risk` is `read`, `create`, `update` or `delete`. The tool annotations come from it. To register only the read tools, keep the tools where `risk` is `read`.
- A tool returns an API error as an `isError` result. It does not throw.

These operations have a risk that is different from the default for their HTTP method:

- `importProducts` is `update`, because it changes or removes existing data.
- `detachNodes` is `update`, because it changes or removes existing data.
- `buildChildProducts` is `update`, because it changes or removes existing data.

`pim_import_products` uploads a CSV file. Give the file in `file` as a `data:` URI, for example `data:<media type>;base64,<data>`, and its name in `file_name`. The largest file is 52,428,800 bytes (50 MiB). The limit is the documented limit of the API. If the file is larger, the URI is not valid, or the value is a URL, the tool returns an `isError` result and sends nothing. The tool never downloads a URL.
