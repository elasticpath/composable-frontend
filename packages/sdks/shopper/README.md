# @epcc-sdk/sdks-shopper

A TypeScript client for a storefront on Elastic Path Composable Commerce. It contains the APIs that a storefront usually calls, in one package, and manages the shopper token in the browser. The functions, types and Zod schemas are generated from the OpenAPI specs of the APIs.

## Installation

```bash
npm install @epcc-sdk/sdks-shopper
```

## Quick start

```ts
import {
  configureClient,
  getByContextAllProducts,
} from "@epcc-sdk/sdks-shopper"

configureClient(
  { baseUrl: "https://euwest.api.elasticpath.com" },
  { clientId: "your-client-id" },
)

const { data, error } = await getByContextAllProducts()
```

`configureClient` sets up the `client` that the package exports. All operations use that client when you do not give them one.

The client gets an implicit token with your client ID, so no secret goes to the browser. It adds the token to each request and gets a new token before the token expires. After a 401 response, it gets a new token and sends the request one more time. After a 408 or 429 response, or after a 5xx response to a request that is safe to send again, it waits and sends the request again.

A failed request does not throw. The operation returns the error in `error`.

## Base URL

Set `baseUrl` to the API host of your region, with no path. Each operation adds its own path.

## Authentication options

The second argument of `configureClient` takes these options:

| Option          | What it does                                                                                                          |
| --------------- | --------------------------------------------------------------------------------------------------------------------- |
| `clientId`      | The client ID of your store. It is required.                                                                          |
| `storage`       | Where the client keeps the token: `"localStorage"` (the default), `"cookie"`, or your own `StorageAdapter`.           |
| `cookie`        | The cookie options, for example `sameSite`, `secure` and `maxAge`, when `storage` is `"cookie"`.                      |
| `tokenProvider` | Your own function that gets a token, in place of the implicit grant.                                                  |
| `retry`         | The options of `createRetryFetch`. Set it to `false` to stop the retries. The client still gets new tokens.           |
| `wrapUserFetch` | If you give a `fetch` in the first argument, the client adds authentication and retries to it. The default is `true`. |

With `"localStorage"`, all browser tabs use the same token. With `"cookie"`, the cookie is readable by JavaScript.

## A separate client

`createShopperClient` takes the same arguments and returns a new client. Use it for more than one store, or when you do not want to change the exported `client`. Give this client to each operation.

```ts
import {
  createShopperClient,
  getByContextAllProducts,
} from "@epcc-sdk/sdks-shopper"

const { client, auth } = createShopperClient(
  { baseUrl: "https://euwest.api.elasticpath.com" },
  { clientId: "your-client-id" },
)

const { data } = await getByContextAllProducts({ client })
```

Both functions return `{ client, auth }`. Use `auth` to control the token:

```ts
const token = await auth.getValidAccessToken()
const current = auth.getSnapshot()
await auth.refresh()
auth.clear()
```

`getValidAccessToken` returns the token and gets a new one if necessary. `getSnapshot` returns the stored token and sends no request. `refresh` gets a new token. `clear` removes the stored token.

## Visitor ID and analytics

`createShopperClient` takes a third argument with two options. Without them, the client sends no visitor or analytics header.

| Option         | What it does                                                                                                                     |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `visitor`      | A `Visitor`, or a function that returns one for each request. The client sends `EP-Visitor-Id` and `EP-Visitor-Consent`.         |
| `analyticsOff` | When `true`, the client sends `EP-Analytics: off` on each request, whatever the visitor. Use it for staff, test and bot traffic. |

`resolveVisitor` reads the request, calls your consent function, and returns the visitor and the `Set-Cookie` values for the response. This package exports it, and everything else from `@epcc-sdk/visitor`, so you install only this package. The `@epcc-sdk/visitor` README describes the cookies, the headers, the visitor states and the consent function.

```ts
import {
  createShopperClient,
  getByContextAllProducts,
  resolveVisitor,
} from "@epcc-sdk/sdks-shopper"

const { visitor, setCookies } = await resolveVisitor(request, { consent })

const { client } = createShopperClient(
  { baseUrl: "https://euwest.api.elasticpath.com" },
  { clientId: "your-client-id" },
  { visitor },
)

const { data } = await getByContextAllProducts({ client })
```

When one client serves many shoppers on a server, give `visitor` a function that returns the visitor of the current request.

For a client that you make with `createClient`, add `createVisitorInterceptor(visitor)` and `createAnalyticsOffInterceptor()` as request interceptors. `configureClient` has neither option.

### Single-page apps with no server

A single-page app sends the headers from the browser. `createBrowserVisitor` returns a function that you give to the `visitor` option. It also comes from this package, so you install only this package.

```ts
import {
  createBrowserVisitor,
  createShopperClient,
  hasBrowserGlobalPrivacyControl,
} from "@epcc-sdk/sdks-shopper"

const visitor = createBrowserVisitor({
  consent: () => {
    if (hasBrowserGlobalPrivacyControl()) return { state: "objected" }
    return myCmp.hasAcceptedAll()
      ? { state: "granted", purposes: ["analytics", "personalization"] }
      : { state: "none" }
  },
})

const { client } = createShopperClient(
  { baseUrl: "https://euwest.api.elasticpath.com" },
  { clientId: "your-client-id" },
  { visitor },
)
```

Your consent function reads your consent management platform in the browser and runs on every request. Without consent, the id lives in memory only. It stays the same until the page loads again. It is sent with `EP-Visitor-Consent: none`, and the function sets no cookie. With consent, the function writes the `ep_vid` cookie with JavaScript. An objection clears `ep_vid` and sends no visitor headers. Safari limits a cookie that JavaScript writes to 7 days, so a lasting id in Safari lasts 7 days at most. The `@epcc-sdk/visitor` README, section "Browser-only storefronts", has the details.

Elastic Path allows `EP-Visitor-Id`, `EP-Visitor-Consent` and `EP-Analytics` in its CORS preflight response, so a browser can send them.

## Read a whole list

A list operation returns one page of records. `iterateRecords` reads all the pages and gives one record at a time. The first argument is the list operation. The second argument is its options.

```ts
import { getCustomerOrders, iterateRecords } from "@epcc-sdk/sdks-shopper"

for await (const order of iterateRecords(getCustomerOrders, {
  client,
  query: { sort: "created_at" },
})) {
  console.log(order.id)
}
```

`iteratePages` gives one response body at a time. Use it when you need `included` or `meta`, or when you write records in batches.

```ts
import { getByContextAllProducts, iteratePages } from "@epcc-sdk/sdks-shopper"

for await (const page of iteratePages(getByContextAllProducts, {
  client,
  query: { include: ["main_image"] },
})) {
  console.log(page.data, page.included?.main_images)
}
```

- Each page is requested when the loop gets to it. `break` stops the requests.
- `page[limit]` is 100 by default. `page[offset]` is 0 by default. To change them, set them in `query`. A `page[limit]` below 1 throws a `RangeError`.
- `iteratePages` does not give an empty page. An empty list gives no pages.
- If the operation has no `page[offset]` parameter, or its `data` is not an array, TypeScript reports an error.
- `throwOnError` is not an option of these functions. A failed read always throws.

If a page cannot be read, the loop throws a `ListReadError`. The records that you already received are correct, but the list is not complete.

| Property | Value                                                                    |
| -------- | ------------------------------------------------------------------------ |
| `reason` | `request_failed`, `offset_limit` or `incomplete`                         |
| `status` | The response status, or `0` if there was no response                     |
| `body`   | The response body, for example the `errors` of the API                   |
| `offset` | The `page[offset]` of the page that failed                               |
| `filter` | The `filter` of the page that failed                                     |
| `cause`  | The original error, for example a network error or a `TokenRequestError` |

If `reason` is `request_failed`, you can start a new read from the page that failed. Set `page[offset]` in `query` to the value from the error. If the operation has a `filter` parameter, set `filter` to the value from the error too. `getAllCurrencies` types `page[offset]` as a string, so convert the value with `String(error.offset)`. If the loop was past the offset limit, the new read can repeat some records that you already received.

If `reason` is `incomplete`, the list ended below the total that the API reports as exact. Read the list again from the start. A new read from `offset` can end without an error and miss the same records.

### Read past the offset limit

The API refuses a `page[offset]` above a limit with a 400 response. The limit is a setting of the store, and the default is 10,000. To read a longer list, set `sort` to `id` or `created_at`, if the list supports it.

When the API refuses an offset, the loop starts again at offset 0 with a filter that asks for the records from the last one onward. It adds this filter to your `filter`, and it leaves out the records that it already gave. In these pages, `meta.results.total` counts only the records that match both filters.

In these cases the loop cannot continue, and `reason` is `offset_limit`:

- The `sort` is not `id` or `created_at`. A descending order, for example `-created_at`, does not work.
- The records did not come in ascending order. Some services ignore a `sort` that they do not support.
- The first and last records before the limit have the same `created_at`.
- A record has no `id`, or no value for the `sort`.
- The API refuses or ignores the added filter.
- The last record before the limit does not come back, for example because it was deleted.

The `message` of the error gives the case. If the list has a `filter` parameter, use a `filter` that makes the list shorter. A list with no `filter` parameter cannot be read past the limit.

If a record is added or deleted during the read, the loop can still repeat or miss a record. The order `created_at` makes this less likely.

## Carts

`initializeCart` returns the ID of the cart of the shopper. If the browser has no cart ID in `localStorage`, it makes a cart and stores its ID. `getCartId` reads the stored ID. Both use the exported `client`, so call `configureClient` first.

```ts
import { getCartItems, initializeCart } from "@epcc-sdk/sdks-shopper"

const cartId = await initializeCart()
const { data } = await getCartItems({ path: { cartID: cartId } })
```

## React Query

The `./react-query` export has query options, query keys and mutations for TanStack Query 5. Install `@tanstack/react-query` only if you use this export.

```ts
import { useQuery } from "@tanstack/react-query"
import { getByContextProductOptions } from "@epcc-sdk/sdks-shopper/react-query"

const { data } = useQuery(
  getByContextProductOptions({ path: { product_id: productId } }),
)
```

The options use the exported `client` when you do not give them one, so call `configureClient` first.

## Zod schemas

The `./zod` export has a Zod schema for each request and response. `zod` 4 is an optional peer dependency, so the main export does not import it.

```ts
import { zGetByContextAllProductsResponse } from "@epcc-sdk/sdks-shopper/zod"

const result = zGetByContextAllProductsResponse.safeParse(data)
```

A field that the spec gives as `int64` is a `number` in the types and in the schemas.

## Make the client yourself

The package exports the parts that `createShopperClient` uses: `createTokenSource`, `implicitProvider`, `createAuthCallback`, `createAuthenticatedFetch`, `createRetryFetch`, `localStorageAdapter`, `memoryStorage`, `createClient` and `createConfig`. Use them when you need your own token source or your own `fetch`.

1. Make `createAuthCallback` and `createAuthenticatedFetch` from the same token source. `createAuthenticatedFetch` replaces only a token that came from its own source.
2. Put `createAuthenticatedFetch` inside `createRetryFetch`. In the other order, each retry sends the expired token again.

Do not add the token with a request interceptor. An interceptor cannot see the response, so it cannot get a new token after a 401 response.
