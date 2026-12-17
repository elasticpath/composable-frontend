---
"@epcc-sdk/sdks-runtime": minor
"@epcc-sdk/sdks-shopper": minor
"@epcc-sdk/commerce-extensions": minor
---

Add `iterateRecords` and `iteratePages`, which read every page of a list. `iterateRecords` gives one record at a time, and `iteratePages` gives one response body at a time. Both take a list function and its options. If a page cannot be read, they throw a `ListReadError` with the `reason`, the `status`, the response `body` and the `offset`.
