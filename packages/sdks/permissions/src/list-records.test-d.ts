import { describe, expectTypeOf, it } from "vitest"
import {
  client,
  getACustomUserRole,
  listCustomUserRoles,
  iteratePages,
  iterateRecords,
} from "./index"
import type { CustomUserRole } from "./index"

type ItemOf<T> = T extends AsyncGenerator<infer Item> ? Item : never

describe("the types that come from the list function", () => {
  it("gives the record type of listCustomUserRoles", () => {
    const records = iterateRecords(listCustomUserRoles, { client })
    type Item = ItemOf<typeof records>

    expectTypeOf<Item>().toEqualTypeOf<CustomUserRole>()
    expectTypeOf<Item>().not.toBeAny()
    expectTypeOf<Item>().not.toBeNever()
  })

  it("gives pages whose data is a list of the records", () => {
    const pages = iteratePages(listCustomUserRoles, { client })
    type Page = ItemOf<typeof pages>

    expectTypeOf<Page["data"]>().toEqualTypeOf<CustomUserRole[]>()
  })

  it("takes the options of listCustomUserRoles", () => {
    iterateRecords(listCustomUserRoles, {
      client,
      query: { sort: "created_at", "page[limit]": 10, "page[offset]": 20 },
    })
    iteratePages(listCustomUserRoles, {
      client,
      query: { sort: "created_at", "page[limit]": 10, "page[offset]": 20 },
    })

    iterateRecords(listCustomUserRoles, {
      client,
      // @ts-expect-error
      query: { colour: "red" },
    })
    iterateRecords(listCustomUserRoles, {
      client,
      // @ts-expect-error
      throwOnError: true,
    })
    iteratePages(listCustomUserRoles, {
      client,
      // @ts-expect-error
      throwOnError: false,
    })
  })
})

describe("the functions that are refused", () => {
  it("refuses getACustomUserRole, which has no page[offset]", () => {
    // @ts-expect-error
    iterateRecords(getACustomUserRole, {
      client,
      path: { "custom-user-role-id": "role" },
    })
    // @ts-expect-error
    iteratePages(getACustomUserRole, {
      client,
      path: { "custom-user-role-id": "role" },
    })
  })

  it("refuses a paged function whose data is not an array", () => {
    const readOneRecord = async (
      _options?: Parameters<typeof listCustomUserRoles>[0],
    ): Promise<{ data?: { data?: CustomUserRole } }> => ({})

    // @ts-expect-error
    iterateRecords(readOneRecord, { client })
    // @ts-expect-error
    iteratePages(readOneRecord, { client })
  })
})
