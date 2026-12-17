import { describe, expectTypeOf, it } from "vitest"
import {
  client,
  getAllEntries,
  getAllFlows,
  iteratePages,
  iterateRecords,
} from "./index"
import type { Entry } from "./index"

type ItemOf<T> = T extends AsyncGenerator<infer Item> ? Item : never

describe("the types that come from the list function", () => {
  it("gives the record type of getAllEntries", () => {
    const records = iterateRecords(getAllEntries, {
      client,
      path: { flowSlug: "flow" },
    })
    type Item = ItemOf<typeof records>

    expectTypeOf<Item>().toEqualTypeOf<Entry>()
    expectTypeOf<Item>().not.toBeAny()
    expectTypeOf<Item>().not.toBeNever()
  })

  it("gives pages whose data is a list of the records", () => {
    const pages = iteratePages(getAllEntries, {
      client,
      path: { flowSlug: "flow" },
    })
    type Page = ItemOf<typeof pages>

    expectTypeOf<Page["data"]>().toEqualTypeOf<Entry[]>()
  })

  it("takes the options of getAllEntries", () => {
    iterateRecords(getAllEntries, {
      client,
      path: { flowSlug: "flow" },
      query: { "page[limit]": "10", "page[offset]": "20" },
    })
    iteratePages(getAllEntries, {
      client,
      path: { flowSlug: "flow" },
      query: { "page[limit]": "10", "page[offset]": "20" },
    })

    iterateRecords(getAllEntries, {
      client,
      path: { flowSlug: "flow" },
      // @ts-expect-error
      query: { colour: "red" },
    })
    iterateRecords(getAllEntries, {
      client,
      path: { flowSlug: "flow" },
      // @ts-expect-error
      throwOnError: true,
    })
    iteratePages(getAllEntries, {
      client,
      path: { flowSlug: "flow" },
      // @ts-expect-error
      throwOnError: false,
    })
  })

  it("accepts paging parameters that the list function types as strings", () => {
    iterateRecords(getAllEntries, {
      client,
      path: { flowSlug: "flow" },
      query: { "page[limit]": "10", "page[offset]": "20" },
    })
    iteratePages(getAllEntries, {
      client,
      path: { flowSlug: "flow" },
      query: { "page[limit]": "10", "page[offset]": "20" },
    })

    iterateRecords(getAllEntries, {
      client,
      path: { flowSlug: "flow" },
      // @ts-expect-error
      query: { "page[limit]": 10 },
    })
    iterateRecords(getAllEntries, {
      client,
      path: { flowSlug: "flow" },
      // @ts-expect-error
      query: { "page[offset]": 20 },
    })
  })
})

describe("the functions that are refused", () => {
  it("refuses getAllFlows, which has no page[offset]", () => {
    // @ts-expect-error
    iterateRecords(getAllFlows, { client })
    // @ts-expect-error
    iteratePages(getAllFlows, { client })
  })

  it("refuses a paged function whose data is not an array", () => {
    const readOneRecord = async (
      _options?: Parameters<typeof getAllEntries>[0],
    ): Promise<{ data?: { data?: Entry } }> => ({})

    // @ts-expect-error
    iterateRecords(readOneRecord, { client, path: { flowSlug: "flow" } })
    // @ts-expect-error
    iteratePages(readOneRecord, { client, path: { flowSlug: "flow" } })
  })
})
