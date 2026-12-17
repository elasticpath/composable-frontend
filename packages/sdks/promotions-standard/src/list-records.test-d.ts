import { describe, expectTypeOf, it } from "vitest"
import {
  client,
  getAPromotion,
  getAllPromotions,
  iteratePages,
  iterateRecords,
} from "./index"
import type { DataPromotionObject } from "./index"

type ItemOf<T> = T extends AsyncGenerator<infer Item> ? Item : never

describe("the types that come from the list function", () => {
  it("gives the record type of getAllPromotions", () => {
    const records = iterateRecords(getAllPromotions, { client })
    type Item = ItemOf<typeof records>

    expectTypeOf<Item>().toEqualTypeOf<DataPromotionObject>()
    expectTypeOf<Item>().not.toBeAny()
    expectTypeOf<Item>().not.toBeNever()
  })

  it("gives pages whose data is a list of the records", () => {
    const pages = iteratePages(getAllPromotions, { client })
    type Page = ItemOf<typeof pages>

    expectTypeOf<Page["data"]>().toEqualTypeOf<DataPromotionObject[]>()
  })

  it("takes the options of getAllPromotions", () => {
    iterateRecords(getAllPromotions, {
      client,
      query: { "page[limit]": "10", "page[offset]": "20" },
    })
    iteratePages(getAllPromotions, {
      client,
      query: { "page[limit]": "10", "page[offset]": "20" },
    })

    iterateRecords(getAllPromotions, {
      client,
      // @ts-expect-error
      query: { colour: "red" },
    })
    iterateRecords(getAllPromotions, {
      client,
      // @ts-expect-error
      throwOnError: true,
    })
    iteratePages(getAllPromotions, {
      client,
      // @ts-expect-error
      throwOnError: false,
    })
  })

  it("accepts paging parameters that the list function types as strings", () => {
    iterateRecords(getAllPromotions, {
      client,
      query: { "page[limit]": "10", "page[offset]": "20" },
    })
    iteratePages(getAllPromotions, {
      client,
      query: { "page[limit]": "10", "page[offset]": "20" },
    })

    iterateRecords(getAllPromotions, {
      client,
      // @ts-expect-error
      query: { "page[limit]": 10 },
    })
    iterateRecords(getAllPromotions, {
      client,
      // @ts-expect-error
      query: { "page[offset]": 20 },
    })
  })
})

describe("the functions that are refused", () => {
  it("refuses getAPromotion, which has no page[offset]", () => {
    // @ts-expect-error
    iterateRecords(getAPromotion, {
      client,
      path: { promotionID: "promotion" },
    })
    // @ts-expect-error
    iteratePages(getAPromotion, { client, path: { promotionID: "promotion" } })
  })

  it("refuses a paged function whose data is not an array", () => {
    const readOneRecord = async (
      _options?: Parameters<typeof getAllPromotions>[0],
    ): Promise<{ data?: { data?: DataPromotionObject } }> => ({})

    // @ts-expect-error
    iterateRecords(readOneRecord, { client })
    // @ts-expect-error
    iteratePages(readOneRecord, { client })
  })
})
