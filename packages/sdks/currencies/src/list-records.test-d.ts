import { describe, expectTypeOf, it } from "vitest"
import {
  client,
  getACurrency,
  getAllCurrencies,
  iteratePages,
  iterateRecords,
} from "./index"
import type { ResponseCurrency } from "./index"

type ItemOf<T> = T extends AsyncGenerator<infer Item> ? Item : never

describe("the types that come from the list function", () => {
  it("gives the record type of getAllCurrencies", () => {
    const records = iterateRecords(getAllCurrencies, { client })
    type Item = ItemOf<typeof records>

    expectTypeOf<Item>().toEqualTypeOf<ResponseCurrency>()
    expectTypeOf<Item>().not.toBeAny()
    expectTypeOf<Item>().not.toBeNever()
  })

  it("gives pages whose data is a list of the records", () => {
    const pages = iteratePages(getAllCurrencies, { client })
    type Page = ItemOf<typeof pages>

    expectTypeOf<Page["data"]>().toEqualTypeOf<ResponseCurrency[]>()
  })

  it("takes the options of getAllCurrencies", () => {
    iterateRecords(getAllCurrencies, {
      client,
      query: { "page[limit]": "10", "page[offset]": "20" },
    })
    iteratePages(getAllCurrencies, {
      client,
      query: { "page[limit]": "10", "page[offset]": "20" },
    })

    iterateRecords(getAllCurrencies, {
      client,
      // @ts-expect-error
      query: { colour: "red" },
    })
    iterateRecords(getAllCurrencies, {
      client,
      // @ts-expect-error
      throwOnError: true,
    })
    iteratePages(getAllCurrencies, {
      client,
      // @ts-expect-error
      throwOnError: false,
    })
  })

  it("accepts paging parameters that the list function types as strings", () => {
    iterateRecords(getAllCurrencies, {
      client,
      query: { "page[limit]": "10", "page[offset]": "20" },
    })
    iteratePages(getAllCurrencies, {
      client,
      query: { "page[limit]": "10", "page[offset]": "20" },
    })

    iterateRecords(getAllCurrencies, {
      client,
      // @ts-expect-error
      query: { "page[limit]": 10 },
    })
    iterateRecords(getAllCurrencies, {
      client,
      // @ts-expect-error
      query: { "page[offset]": 20 },
    })
  })
})

describe("the functions that are refused", () => {
  it("refuses getACurrency, which has no page[offset]", () => {
    // @ts-expect-error
    iterateRecords(getACurrency, { client, path: { currencyID: "currency" } })
    // @ts-expect-error
    iteratePages(getACurrency, { client, path: { currencyID: "currency" } })
  })

  it("refuses a paged function whose data is not an array", () => {
    const readOneRecord = async (
      _options?: Parameters<typeof getAllCurrencies>[0],
    ): Promise<{ data?: { data?: ResponseCurrency } }> => ({})

    // @ts-expect-error
    iterateRecords(readOneRecord, { client })
    // @ts-expect-error
    iteratePages(readOneRecord, { client })
  })
})
