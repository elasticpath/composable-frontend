import { describe, expectTypeOf, it } from "vitest"
import {
  client,
  getAnApplicationKey,
  listApplicationKeys,
  iteratePages,
  iterateRecords,
} from "./index"
import type { ApplicationKey } from "./index"

type ItemOf<T> = T extends AsyncGenerator<infer Item> ? Item : never

describe("the types that come from the list function", () => {
  it("gives the record type of listApplicationKeys", () => {
    const records = iterateRecords(listApplicationKeys, { client })
    type Item = ItemOf<typeof records>

    expectTypeOf<Item>().toEqualTypeOf<ApplicationKey>()
    expectTypeOf<Item>().not.toBeAny()
    expectTypeOf<Item>().not.toBeNever()
  })

  it("gives pages whose data is a list of the records", () => {
    const pages = iteratePages(listApplicationKeys, { client })
    type Page = ItemOf<typeof pages>

    expectTypeOf<Page["data"]>().toEqualTypeOf<ApplicationKey[]>()
  })

  it("takes the options of listApplicationKeys", () => {
    iterateRecords(listApplicationKeys, {
      client,
      query: { "page[limit]": 10, "page[offset]": 20 },
    })
    iteratePages(listApplicationKeys, {
      client,
      query: { "page[limit]": 10, "page[offset]": 20 },
    })

    iterateRecords(listApplicationKeys, {
      client,
      // @ts-expect-error
      query: { colour: "red" },
    })
    iterateRecords(listApplicationKeys, {
      client,
      // @ts-expect-error
      throwOnError: true,
    })
    iteratePages(listApplicationKeys, {
      client,
      // @ts-expect-error
      throwOnError: false,
    })
  })
})

describe("the functions that are refused", () => {
  it("refuses getAnApplicationKey, which has no page[offset]", () => {
    // @ts-expect-error
    iterateRecords(getAnApplicationKey, {
      client,
      path: { "application-key-id": "key" },
    })
    // @ts-expect-error
    iteratePages(getAnApplicationKey, {
      client,
      path: { "application-key-id": "key" },
    })
  })

  it("refuses a paged function whose data is not an array", () => {
    const readOneRecord = async (
      _options?: Parameters<typeof listApplicationKeys>[0],
    ): Promise<{ data?: { data?: ApplicationKey } }> => ({})

    // @ts-expect-error
    iterateRecords(readOneRecord, { client })
    // @ts-expect-error
    iteratePages(readOneRecord, { client })
  })
})
