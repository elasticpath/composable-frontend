import { describe, expectTypeOf, it } from "vitest"
import {
  client,
  getACustomApi,
  iteratePages,
  iterateRecords,
  listCustomApiEntries,
  listCustomApis,
} from "./index"
import type { CustomApi, CustomApiEntry, PaginationMeta } from "./index"

const path = { "custom-api-id": "api" }

type ItemOf<T> = T extends AsyncGenerator<infer Item> ? Item : never

describe("the types that come from the list function", () => {
  it("gives the record type", () => {
    const apis = iterateRecords(listCustomApis, { client })
    const entries = iterateRecords(listCustomApiEntries, { client, path })

    expectTypeOf<ItemOf<typeof apis>>().toEqualTypeOf<CustomApi>()
    expectTypeOf<ItemOf<typeof entries>>().toEqualTypeOf<CustomApiEntry>()
  })

  it("gives the page type with its data present", () => {
    const pages = iteratePages(listCustomApis, { client })

    expectTypeOf<ItemOf<typeof pages>["data"]>().toEqualTypeOf<CustomApi[]>()
    expectTypeOf<ItemOf<typeof pages>["meta"]>().toEqualTypeOf<
      PaginationMeta | undefined
    >()
  })

  it("takes the options of the list function", () => {
    iterateRecords(listCustomApis)
    iterateRecords(listCustomApis, {
      client,
      headers: { "EP-Store-Id": "store" },
      query: { filter: "eq(slug,wishlists)", "page[limit]": 10 },
    })

    // @ts-expect-error
    iterateRecords(listCustomApis, { client, query: { colour: "red" } })
    // @ts-expect-error
    iterateRecords(listCustomApis, { client, throwOnError: true })
    // @ts-expect-error
    iteratePages(listCustomApis, { client, throwOnError: false })
  })

  it("requires the path that the list function requires", () => {
    // @ts-expect-error
    iterateRecords(listCustomApiEntries)
    // @ts-expect-error
    iterateRecords(listCustomApiEntries, { client })
    // @ts-expect-error
    iteratePages(listCustomApiEntries, { client, path: { colour: "red" } })
  })
})

describe("the functions that are refused", () => {
  it("refuses a function with no page[offset]", () => {
    // @ts-expect-error
    iterateRecords(getACustomApi)
    // @ts-expect-error
    iterateRecords(getACustomApi, { client, path: { custom_api_id: "api" } })
    // @ts-expect-error
    iteratePages(getACustomApi, { client, path: { custom_api_id: "api" } })
  })
})
