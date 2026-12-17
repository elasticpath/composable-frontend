import { describe, expectTypeOf, it } from "vitest"
import {
  client,
  getCartItems,
  getCarts,
  getCustomerOrders,
  iteratePages,
  iterateRecords,
} from "./index"
import type { OrderResponse } from "./index"

type ItemOf<T> = T extends AsyncGenerator<infer Item> ? Item : never

describe("the types that come from the list function", () => {
  it("gives the record type of getCustomerOrders", () => {
    const records = iterateRecords(getCustomerOrders, { client })
    type Item = ItemOf<typeof records>

    expectTypeOf<Item>().toEqualTypeOf<OrderResponse>()
    expectTypeOf<Item>().not.toBeAny()
    expectTypeOf<Item>().not.toBeNever()
  })

  it("gives pages whose data is a list of the records", () => {
    const pages = iteratePages(getCustomerOrders, { client })
    type Page = ItemOf<typeof pages>

    expectTypeOf<Page["data"]>().toEqualTypeOf<OrderResponse[]>()
  })

  it("accepts getCarts", () => {
    const records = iterateRecords(getCarts, { client })

    expectTypeOf<ItemOf<typeof records>>().not.toBeAny()
    expectTypeOf<ItemOf<typeof records>>().not.toBeNever()
  })

  it("takes the options of getCustomerOrders", () => {
    iterateRecords(getCustomerOrders, {
      client,
      query: { sort: "created_at", "page[limit]": 10, "page[offset]": 20 },
    })
    iteratePages(getCustomerOrders, {
      client,
      query: { sort: "created_at", "page[limit]": 10, "page[offset]": 20 },
    })

    iterateRecords(getCustomerOrders, {
      client,
      // @ts-expect-error
      query: { colour: "red" },
    })
    iterateRecords(getCustomerOrders, {
      client,
      // @ts-expect-error
      throwOnError: true,
    })
    iteratePages(getCustomerOrders, {
      client,
      // @ts-expect-error
      throwOnError: false,
    })
  })
})

describe("the functions that are refused", () => {
  it("refuses getCartItems, which has no page[offset]", () => {
    // @ts-expect-error
    iterateRecords(getCartItems, { client, path: { cartID: "cart" } })
    // @ts-expect-error
    iteratePages(getCartItems, { client, path: { cartID: "cart" } })
  })

  it("refuses a paged function whose data is not an array", () => {
    const readOneRecord = async (
      _options?: Parameters<typeof getCustomerOrders>[0],
    ): Promise<{ data?: { data?: OrderResponse } }> => ({})

    // @ts-expect-error
    iterateRecords(readOneRecord, { client })
    // @ts-expect-error
    iteratePages(readOneRecord, { client })
  })
})
