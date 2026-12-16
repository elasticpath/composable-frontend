---
"@epcc-sdk/sdks-cart-checkout-order": minor
"@epcc-sdk/sdks-shopper": minor
---

Regenerate from the upstream `cart_checkout` spec (spec version 26.1214.8692617, published 2026-12-14T17:13:28Z).

Adds 52 exported symbols.

`Contact.name` and `Contact.email` on an order are now required, so code that builds a partial `Contact` stops compiling.
