import { describe, expectTypeOf, it } from "vitest"
import {
  client,
  getPricebookById,
  getPricebooks,
  iteratePages,
  iterateRecords,
} from "./index"
import type { Pricebook } from "./index"

type ItemOf<T> = T extends AsyncGenerator<infer Item> ? Item : never

describe("the types that come from the list function", () => {
  it("gives the record type of getPricebooks", () => {
    const records = iterateRecords(getPricebooks, { client })
    type Item = ItemOf<typeof records>

    expectTypeOf<Item>().toEqualTypeOf<Pricebook>()
    expectTypeOf<Item>().not.toBeAny()
    expectTypeOf<Item>().not.toBeNever()
  })

  it("gives pages whose data is a list of the records", () => {
    const pages = iteratePages(getPricebooks, { client })
    type Page = ItemOf<typeof pages>

    expectTypeOf<Page["data"]>().toEqualTypeOf<Pricebook[]>()
  })

  it("takes the options of getPricebooks", () => {
    iterateRecords(getPricebooks, {
      client,
      query: { "page[limit]": 10, "page[offset]": 20 },
    })
    iteratePages(getPricebooks, {
      client,
      query: { "page[limit]": 10, "page[offset]": 20 },
    })

    iterateRecords(getPricebooks, {
      client,
      // @ts-expect-error
      query: { colour: "red" },
    })
    iterateRecords(getPricebooks, {
      client,
      // @ts-expect-error
      throwOnError: true,
    })
    iteratePages(getPricebooks, {
      client,
      // @ts-expect-error
      throwOnError: false,
    })
  })
})

describe("the functions that are refused", () => {
  it("refuses getPricebookById, which has no page[offset]", () => {
    // @ts-expect-error
    iterateRecords(getPricebookById, {
      client,
      path: { pricebookID: "pricebook" },
    })
    // @ts-expect-error
    iteratePages(getPricebookById, {
      client,
      path: { pricebookID: "pricebook" },
    })
  })

  it("refuses a paged function whose data is not an array", () => {
    const readOneRecord = async (
      _options?: Parameters<typeof getPricebooks>[0],
    ): Promise<{ data?: { data?: Pricebook } }> => ({})

    // @ts-expect-error
    iterateRecords(readOneRecord, { client })
    // @ts-expect-error
    iteratePages(readOneRecord, { client })
  })
})
