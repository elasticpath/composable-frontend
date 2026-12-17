import { describe, expectTypeOf, it } from "vitest"
import {
  client,
  getRulePromotionById,
  getRulePromotions,
  iteratePages,
  iterateRecords,
} from "./index"
import type { RulePromotionItem } from "./index"

type ItemOf<T> = T extends AsyncGenerator<infer Item> ? Item : never

describe("the types that come from the list function", () => {
  it("gives the record type of getRulePromotions", () => {
    const records = iterateRecords(getRulePromotions, { client })
    type Item = ItemOf<typeof records>

    expectTypeOf<Item>().toEqualTypeOf<RulePromotionItem>()
    expectTypeOf<Item>().not.toBeAny()
    expectTypeOf<Item>().not.toBeNever()
  })

  it("gives pages whose data is a list of the records", () => {
    const pages = iteratePages(getRulePromotions, { client })
    type Page = ItemOf<typeof pages>

    expectTypeOf<Page["data"]>().toEqualTypeOf<RulePromotionItem[]>()
  })

  it("takes the options of getRulePromotions", () => {
    iterateRecords(getRulePromotions, {
      client,
      query: { "page[limit]": 10, "page[offset]": 20 },
    })
    iteratePages(getRulePromotions, {
      client,
      query: { "page[limit]": 10, "page[offset]": 20 },
    })

    iterateRecords(getRulePromotions, {
      client,
      // @ts-expect-error
      query: { colour: "red" },
    })
    iterateRecords(getRulePromotions, {
      client,
      // @ts-expect-error
      throwOnError: true,
    })
    iteratePages(getRulePromotions, {
      client,
      // @ts-expect-error
      throwOnError: false,
    })
  })
})

describe("the functions that are refused", () => {
  it("refuses getRulePromotionById, which has no page[offset]", () => {
    // @ts-expect-error
    iterateRecords(getRulePromotionById, {
      client,
      path: { promotionID: "promotion" },
    })
    // @ts-expect-error
    iteratePages(getRulePromotionById, {
      client,
      path: { promotionID: "promotion" },
    })
  })

  it("refuses a paged function whose data is not an array", () => {
    const readOneRecord = async (
      _options?: Parameters<typeof getRulePromotions>[0],
    ): Promise<{ data?: { data?: RulePromotionItem } }> => ({})

    // @ts-expect-error
    iterateRecords(readOneRecord, { client })
    // @ts-expect-error
    iteratePages(readOneRecord, { client })
  })
})
