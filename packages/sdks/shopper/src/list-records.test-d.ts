import { describe, expectTypeOf, it } from "vitest"
import {
  client,
  getAllCurrencies,
  getByContextAllProducts,
  getByContextChildProducts,
  getByContextProduct,
  getCartItems,
  getCarts,
  getCustomerOrders,
  iteratePages,
  iterateRecords,
  listSubscriptions,
} from "./index"
import type {
  CartResponse,
  IncludedResponse,
  OrderResponse,
  Product,
  ResponseCurrency,
  Subscription,
} from "./index"

type ItemOf<T> = T extends AsyncGenerator<infer Item> ? Item : never

const productPath = { product_id: "product" }

describe("the types that come from the list function", () => {
  it("gives the record type when the spec makes data optional", () => {
    const orders = iterateRecords(getCustomerOrders, { client })
    const products = iterateRecords(getByContextAllProducts, { client })
    const subscriptions = iterateRecords(listSubscriptions, { client })

    expectTypeOf<ItemOf<typeof orders>>().toEqualTypeOf<OrderResponse>()
    expectTypeOf<ItemOf<typeof products>>().toEqualTypeOf<Product>()
    expectTypeOf<ItemOf<typeof subscriptions>>().toEqualTypeOf<Subscription>()
  })

  it("gives the record type when the spec makes data required", () => {
    const carts = iterateRecords(getCarts, { client })

    expectTypeOf<ItemOf<typeof carts>>().toEqualTypeOf<CartResponse>()
  })

  it("gives the record type when the body is an intersection with untyped data", () => {
    const currencies = iterateRecords(getAllCurrencies, { client })

    expectTypeOf<ItemOf<typeof currencies>>().toEqualTypeOf<ResponseCurrency>()
  })

  it("gives the page type with its data present and its included data", () => {
    const pages = iteratePages(getByContextAllProducts, {
      client,
      query: { include: ["main_image"] },
    })
    type Page = ItemOf<typeof pages>

    expectTypeOf<Page["data"]>().toEqualTypeOf<Product[]>()
    expectTypeOf<Page["included"]>().toEqualTypeOf<
      IncludedResponse | undefined
    >()
  })

  it("takes the options of the list function", () => {
    iterateRecords(getCustomerOrders)
    iterateRecords(getCustomerOrders, {
      client,
      query: { sort: "created_at", "page[limit]": 10, "page[offset]": 20 },
    })
    iterateRecords(getByContextChildProducts, { client, path: productPath })

    // @ts-expect-error
    iterateRecords(getCustomerOrders, { client, query: { colour: "red" } })
    // @ts-expect-error
    iterateRecords(getCustomerOrders, { client, throwOnError: true })
    // @ts-expect-error
    iteratePages(getCustomerOrders, { client, throwOnError: false })
    // @ts-expect-error
    iterateRecords(getByContextChildProducts)
    // @ts-expect-error
    iteratePages(getByContextChildProducts, { client })
  })
})

describe("the functions that are refused", () => {
  it("refuses a function with no page[offset]", () => {
    // @ts-expect-error
    iterateRecords(getByContextProduct, { client, path: productPath })
    // @ts-expect-error
    iterateRecords(getCartItems, { client, path: { cartID: "cart" } })
    // @ts-expect-error
    iteratePages(getCartItems, { client, path: { cartID: "cart" } })
  })

  it("refuses a paged function whose data is not an array", () => {
    const readOneOrder = async (
      _options?: Parameters<typeof getCustomerOrders>[0],
    ): Promise<{ data?: { data?: OrderResponse } }> => ({})

    // @ts-expect-error
    iterateRecords(readOneOrder, { client })
    // @ts-expect-error
    iteratePages(readOneOrder, { client })
  })
})
