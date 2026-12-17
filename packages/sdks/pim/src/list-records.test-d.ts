import { describe, expectTypeOf, it } from "vitest"
import {
  client,
  getAllProducts,
  getJob,
  iteratePages,
  iterateRecords,
} from "./index"
import type { IncludedResponse, ProductResponse } from "./index"

type ItemOf<T> = T extends AsyncGenerator<infer Item> ? Item : never

describe("the types that come from the list function", () => {
  it("gives the record type of getAllProducts", () => {
    const records = iterateRecords(getAllProducts, { client })
    type Item = ItemOf<typeof records>

    expectTypeOf<Item>().toEqualTypeOf<ProductResponse>()
    expectTypeOf<Item>().not.toBeAny()
    expectTypeOf<Item>().not.toBeNever()
  })

  it("gives pages whose data is a list of the records", () => {
    const pages = iteratePages(getAllProducts, { client })
    type Page = ItemOf<typeof pages>

    expectTypeOf<Page["data"]>().toEqualTypeOf<ProductResponse[]>()
  })

  it("gives the included data of a page", () => {
    const pages = iteratePages(getAllProducts, {
      client,
      query: { include: ["main_image"] },
    })
    type Page = ItemOf<typeof pages>

    expectTypeOf<Page["data"]>().toEqualTypeOf<ProductResponse[]>()
    expectTypeOf<Page["included"]>().toEqualTypeOf<
      IncludedResponse | undefined
    >()
  })

  it("takes the options of getAllProducts", () => {
    iterateRecords(getAllProducts, {
      client,
      query: { "page[limit]": 10, "page[offset]": 20, include: ["main_image"] },
    })
    iteratePages(getAllProducts, {
      client,
      query: { "page[limit]": 10, "page[offset]": 20, include: ["main_image"] },
    })

    iterateRecords(getAllProducts, {
      client,
      // @ts-expect-error
      query: { colour: "red" },
    })
    iterateRecords(getAllProducts, {
      client,
      // @ts-expect-error
      throwOnError: true,
    })
    iteratePages(getAllProducts, {
      client,
      // @ts-expect-error
      throwOnError: false,
    })
  })
})

describe("the functions that are refused", () => {
  it("refuses getJob, which has no page[offset]", () => {
    // @ts-expect-error
    iterateRecords(getJob, { client, path: { jobID: "job" } })
    // @ts-expect-error
    iteratePages(getJob, { client, path: { jobID: "job" } })
  })

  it("refuses a paged function whose data is not an array", () => {
    const readOneRecord = async (
      _options?: Parameters<typeof getAllProducts>[0],
    ): Promise<{ data?: { data?: ProductResponse } }> => ({})

    // @ts-expect-error
    iterateRecords(readOneRecord, { client })
    // @ts-expect-error
    iteratePages(readOneRecord, { client })
  })
})
