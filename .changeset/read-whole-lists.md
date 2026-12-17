---
"@epcc-sdk/sdks-runtime": minor
"@epcc-sdk/sdks-shopper": minor
"@epcc-sdk/commerce-extensions": minor
---

Add `iterateRecords` and `iteratePages`, which read every page of a list. `iterateRecords` gives one record at a time, and `iteratePages` gives one response body at a time. Both take a list function and its options. If a page cannot be read, they throw a `ListReadError` with the `reason`, the `status`, the response `body`, the `offset` and the `filter`.

The API refuses a `page[offset]` above a limit, 10,000 by default. If the list is sorted by `id` or `created_at`, both functions read past this limit. If they cannot continue, they throw a `ListReadError` with the reason `offset_limit`. If a list ends below a total that the API reports as exact, the reason is `incomplete`.
