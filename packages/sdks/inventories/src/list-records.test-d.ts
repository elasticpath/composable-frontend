import { describe, expectTypeOf, it } from "vitest"
import {
  client,
  getImport,
  listLocations,
  listStock,
  iteratePages,
  iterateRecords,
} from "./index"
import type { Location } from "./index"

type ItemOf<T> = T extends AsyncGenerator<infer Item> ? Item : never

describe("the types that come from the list function", () => {
  it("gives the record type of listLocations", () => {
    const records = iterateRecords(listLocations, { client })
    type Item = ItemOf<typeof records>

    expectTypeOf<Item>().toEqualTypeOf<Location>()
    expectTypeOf<Item>().not.toBeAny()
    expectTypeOf<Item>().not.toBeNever()
  })

  it("gives pages whose data is a list of the records", () => {
    const pages = iteratePages(listLocations, { client })
    type Page = ItemOf<typeof pages>

    expectTypeOf<Page["data"]>().toEqualTypeOf<Location[]>()
  })

  it("accepts listStock", () => {
    const records = iterateRecords(listStock, { client })

    expectTypeOf<ItemOf<typeof records>>().not.toBeAny()
    expectTypeOf<ItemOf<typeof records>>().not.toBeNever()
  })

  it("takes the options of listLocations", () => {
    iterateRecords(listLocations, {
      client,
      query: { sort: "location", "page[limit]": 10, "page[offset]": 20 },
    })
    iteratePages(listLocations, {
      client,
      query: { sort: "location", "page[limit]": 10, "page[offset]": 20 },
    })

    iterateRecords(listLocations, {
      client,
      // @ts-expect-error
      query: { colour: "red" },
    })
    iterateRecords(listLocations, {
      client,
      // @ts-expect-error
      throwOnError: true,
    })
    iteratePages(listLocations, {
      client,
      // @ts-expect-error
      throwOnError: false,
    })
  })
})

describe("the functions that are refused", () => {
  it("refuses getImport, which has page[offset] but does not return a list", () => {
    // @ts-expect-error
    iterateRecords(getImport, { client, path: { import_uuid: "import" } })
    // @ts-expect-error
    iteratePages(getImport, { client, path: { import_uuid: "import" } })
  })
})
