# Page through lists with one hand-written rule

The SDKs need a way to read every record of a paged list. The paging signals in the API responses differ between services, and some are wrong. We use one rule for every list, hand-written in `@epcc-sdk/sdks-runtime` as `iterateRecords` and `iteratePages`:

- The next offset is the current offset plus the number of records received.
- The list ends at an empty page, at a page with the same records as the one before it, in any order, or when the offset reaches a total that the service reports as exact.
- The helper never treats a failure as the end of the list. It throws. An empty or repeated page below a total that the service reports as exact is a failure. It has its own reason, `incomplete`, because a new read from the same offset can end without an error.
- `data: null` is an empty page only if the offset is at or above a total that the service reports as exact. If not, the helper throws.
- The API refuses a `page[offset]` above a limit, 10,000 by default. If the caller sorts by `id` or `created_at`, the helper continues from the last record with a `ge` filter and starts again at offset 0. If not, it throws.

## Why not the other signals

| Signal                     | Problem                                                                                                                        |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `links.next`               | Accounts, orders and promotions return it on every page, also past the end.                                                    |
| `meta.page.total`          | Catalogs and price books return the number of records on the page, not the number of pages.                                    |
| `meta.results.total` alone | Subscriptions and integrations do not return it. Commerce Extensions can return a lower bound.                                 |
| A page shorter than asked  | Some services reduce a `page[limit]` above 100 without an error, so a full page looks short.                                   |
| A fixed limit of 10,000    | `page_offset_limit` is a store setting, and Elastic Path support can change it. The helper reacts to the 400 response instead. |

## Considered options

- **`@hey-api/openapi-ts` output.** Version 0.99.0 detects paged operations only for the TanStack Query plugins, and has no iterator. The request for one is [hey-api/hey-api#4326](https://github.com/hey-api/hey-api/issues/4326).
- **Our own generator plugin**, with one function for each operation and a paging scheme in configuration. One rule covers every list, so there is nothing to configure. The plugin would add about 290 exports, each a wrapper around this helper, and their names could not change after release. A plugin can be added later without a change to the helper.

## Consequences

- A list with no exact total costs one more request, for the empty page.
- A list that cannot be sorted by `id` or `created_at` cannot be read past the offset limit. Products, prices, catalogs, stock and subscriptions are in this group.
- Many services accept a `sort` that they do not support and ignore it. The helper checks the order of the records before it continues past the limit, because a wrong order would lose records without an error.
