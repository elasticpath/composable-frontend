import { describe, expectTypeOf, it } from "vitest"
import {
  client,
  getByContextAllProducts,
  getByContextProduct,
  getCatalogs,
  iteratePages,
  iterateRecords,
} from "./index"
import type { Catalog, IncludedResponse, Product } from "./index"

type ItemOf<T> = T extends AsyncGenerator<infer Item> ? Item : never

describe("the types that come from the list function", () => {
  it("gives the record type of getCatalogs", () => {
    const records = iterateRecords(getCatalogs, { client })
    type Item = ItemOf<typeof records>

    expectTypeOf<Item>().toEqualTypeOf<Catalog>()
    expectTypeOf<Item>().not.toBeAny()
    expectTypeOf<Item>().not.toBeNever()
  })

  it("gives pages whose data is a list of the records", () => {
    const pages = iteratePages(getCatalogs, { client })
    type Page = ItemOf<typeof pages>

    expectTypeOf<Page["data"]>().toEqualTypeOf<Catalog[]>()
  })

  it("gives the included data of a page", () => {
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

  it("takes the options of getCatalogs", () => {
    iterateRecords(getCatalogs, {
      client,
      query: { "page[limit]": 10, "page[offset]": 20 },
    })
    iteratePages(getCatalogs, {
      client,
      query: { "page[limit]": 10, "page[offset]": 20 },
    })

    iterateRecords(getCatalogs, {
      client,
      // @ts-expect-error
      query: { colour: "red" },
    })
    iterateRecords(getCatalogs, {
      client,
      // @ts-expect-error
      throwOnError: true,
    })
    iteratePages(getCatalogs, {
      client,
      // @ts-expect-error
      throwOnError: false,
    })
  })
})

describe("the functions that are refused", () => {
  it("refuses getByContextProduct, which has no page[offset]", () => {
    // @ts-expect-error
    iterateRecords(getByContextProduct, {
      client,
      path: { product_id: "product" },
    })
    // @ts-expect-error
    iteratePages(getByContextProduct, {
      client,
      path: { product_id: "product" },
    })
  })

  it("refuses a paged function whose data is not an array", () => {
    const readOneRecord = async (
      _options?: Parameters<typeof getCatalogs>[0],
    ): Promise<{ data?: { data?: Catalog } }> => ({})

    // @ts-expect-error
    iterateRecords(readOneRecord, { client })
    // @ts-expect-error
    iteratePages(readOneRecord, { client })
  })
})
