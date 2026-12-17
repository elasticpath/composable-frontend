import { describe, expectTypeOf, it } from "vitest"
import {
  client,
  getImport,
  listSubscriptions,
  iteratePages,
  iterateRecords,
} from "./index"
import type { Subscription, SubscriptionIncludes } from "./index"

type ItemOf<T> = T extends AsyncGenerator<infer Item> ? Item : never

describe("the types that come from the list function", () => {
  it("gives the record type of listSubscriptions", () => {
    const records = iterateRecords(listSubscriptions, { client })
    type Item = ItemOf<typeof records>

    expectTypeOf<Item>().toEqualTypeOf<Subscription>()
    expectTypeOf<Item>().not.toBeAny()
    expectTypeOf<Item>().not.toBeNever()
  })

  it("gives pages whose data is a list of the records", () => {
    const pages = iteratePages(listSubscriptions, { client })
    type Page = ItemOf<typeof pages>

    expectTypeOf<Page["data"]>().toEqualTypeOf<Subscription[]>()
  })

  it("gives the included data of a page", () => {
    const pages = iteratePages(listSubscriptions, {
      client,
      query: { include: ["plans"] },
    })
    type Page = ItemOf<typeof pages>

    expectTypeOf<Page["data"]>().toEqualTypeOf<Subscription[]>()
    expectTypeOf<Page["included"]>().toEqualTypeOf<
      SubscriptionIncludes | undefined
    >()
  })

  it("takes the options of listSubscriptions", () => {
    iterateRecords(listSubscriptions, {
      client,
      query: { "page[limit]": 10, "page[offset]": 20, include: ["plans"] },
    })
    iteratePages(listSubscriptions, {
      client,
      query: { "page[limit]": 10, "page[offset]": 20, include: ["plans"] },
    })

    iterateRecords(listSubscriptions, {
      client,
      // @ts-expect-error
      query: { colour: "red" },
    })
    iterateRecords(listSubscriptions, {
      client,
      // @ts-expect-error
      throwOnError: true,
    })
    iteratePages(listSubscriptions, {
      client,
      // @ts-expect-error
      throwOnError: false,
    })
  })
})

describe("the functions that are refused", () => {
  it("refuses getImport, which has page[offset] but does not return a list", () => {
    // @ts-expect-error
    iterateRecords(getImport, { client, path: { import_uuid: "import" } })
    // @ts-expect-error
    iteratePages(getImport, { client, path: { import_uuid: "import" } })
  })
})
