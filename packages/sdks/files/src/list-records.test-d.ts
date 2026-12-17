import { describe, expectTypeOf, it } from "vitest"
import {
  client,
  getAFile,
  getAllFiles,
  iteratePages,
  iterateRecords,
} from "./index"
import type { File } from "./index"

type ItemOf<T> = T extends AsyncGenerator<infer Item> ? Item : never

describe("the types that come from the list function", () => {
  it("gives the record type of getAllFiles", () => {
    const records = iterateRecords(getAllFiles, { client })
    type Item = ItemOf<typeof records>

    expectTypeOf<Item>().toEqualTypeOf<File>()
    expectTypeOf<Item>().not.toBeAny()
    expectTypeOf<Item>().not.toBeNever()
  })

  it("gives pages whose data is a list of the records", () => {
    const pages = iteratePages(getAllFiles, { client })
    type Page = ItemOf<typeof pages>

    expectTypeOf<Page["data"]>().toEqualTypeOf<File[]>()
  })

  it("takes the options of getAllFiles", () => {
    iterateRecords(getAllFiles, {
      client,
      query: { "page[limit]": 10, "page[offset]": 20 },
    })
    iteratePages(getAllFiles, {
      client,
      query: { "page[limit]": 10, "page[offset]": 20 },
    })

    iterateRecords(getAllFiles, {
      client,
      // @ts-expect-error
      query: { colour: "red" },
    })
    iterateRecords(getAllFiles, {
      client,
      // @ts-expect-error
      throwOnError: true,
    })
    iteratePages(getAllFiles, {
      client,
      // @ts-expect-error
      throwOnError: false,
    })
  })
})

describe("the functions that are refused", () => {
  it("refuses getAFile, which has no page[offset]", () => {
    // @ts-expect-error
    iterateRecords(getAFile, { client, path: { fileID: "file" } })
    // @ts-expect-error
    iteratePages(getAFile, { client, path: { fileID: "file" } })
  })

  it("refuses a paged function whose data is not an array", () => {
    const readOneRecord = async (
      _options?: Parameters<typeof getAllFiles>[0],
    ): Promise<{ data?: { data?: File } }> => ({})

    // @ts-expect-error
    iterateRecords(readOneRecord, { client })
    // @ts-expect-error
    iteratePages(readOneRecord, { client })
  })
})
