---
"@epcc-sdk/sdks-catalog-search": minor
"@epcc-sdk/sdks-shopper": minor
---

Regenerate from the upstream `catalog_search` spec (spec version 26.1203.8608112, published 2026-12-03T09:59:36Z).

Adds 28 exported symbols, including `bulkSearchOverrides`, which creates or updates the search overrides of up to 100 products in one request.

Some types change, so existing code can stop compiling:

- On a search override, `expires_at` is now `applies_to_releases_created_until`.
- `SearchOverrideField.owner`, `IndexableField.search_name`, `IndexableFieldsAttributes.categories_include_slugs` and `IndexableFieldsAttributes.index_variation_options` are now required. Code that builds these types, such as test data, must set them.
