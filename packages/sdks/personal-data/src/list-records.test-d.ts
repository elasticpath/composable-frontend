import { describe, expectTypeOf, it } from "vitest"
import {
  client,
  getErasureRequest,
  getErasureRequests,
  iteratePages,
  iterateRecords,
} from "./index"
import type { ErasureRequestResponse } from "./index"

type ItemOf<T> = T extends AsyncGenerator<infer Item> ? Item : never

describe("the types that come from the list function", () => {
  it("gives the record type of getErasureRequests", () => {
    const records = iterateRecords(getErasureRequests, { client })
    type Item = ItemOf<typeof records>

    expectTypeOf<Item>().toEqualTypeOf<ErasureRequestResponse>()
    expectTypeOf<Item>().not.toBeAny()
    expectTypeOf<Item>().not.toBeNever()
  })

  it("gives pages whose data is a list of the records", () => {
    const pages = iteratePages(getErasureRequests, { client })
    type Page = ItemOf<typeof pages>

    expectTypeOf<Page["data"]>().toEqualTypeOf<ErasureRequestResponse[]>()
  })

  it("takes the options of getErasureRequests", () => {
    iterateRecords(getErasureRequests, {
      client,
      query: { "page[limit]": 10, "page[offset]": 20 },
    })
    iteratePages(getErasureRequests, {
      client,
      query: { "page[limit]": 10, "page[offset]": 20 },
    })

    iterateRecords(getErasureRequests, {
      client,
      // @ts-expect-error
      query: { colour: "red" },
    })
    iterateRecords(getErasureRequests, {
      client,
      // @ts-expect-error
      throwOnError: true,
    })
    iteratePages(getErasureRequests, {
      client,
      // @ts-expect-error
      throwOnError: false,
    })
  })
})

describe("the functions that are refused", () => {
  it("refuses getErasureRequest, which has no page[offset]", () => {
    // @ts-expect-error
    iterateRecords(getErasureRequest, {
      client,
      path: { erasure_request_id: "request" },
    })
    // @ts-expect-error
    iteratePages(getErasureRequest, {
      client,
      path: { erasure_request_id: "request" },
    })
  })

  it("refuses a paged function whose data is not an array", () => {
    const readOneRecord = async (
      _options?: Parameters<typeof getErasureRequests>[0],
    ): Promise<{ data?: { data?: ErasureRequestResponse } }> => ({})

    // @ts-expect-error
    iterateRecords(readOneRecord, { client })
    // @ts-expect-error
    iteratePages(readOneRecord, { client })
  })
})
