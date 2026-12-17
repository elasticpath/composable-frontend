import { describe, expectTypeOf, it } from "vitest"
import {
  client,
  getV2AuthenticationRealms,
  getV2AuthenticationRealmsRealmId,
  getV2AuthenticationRealmsRealmIdUserAuthenticationInfo,
  iteratePages,
  iterateRecords,
} from "./index"
import type { AuthenticationRealmResponse } from "./index"

type ItemOf<T> = T extends AsyncGenerator<infer Item> ? Item : never

describe("the types that come from the list function", () => {
  it("gives the record type of getV2AuthenticationRealms", () => {
    const records = iterateRecords(getV2AuthenticationRealms, { client })
    type Item = ItemOf<typeof records>

    expectTypeOf<Item>().toEqualTypeOf<AuthenticationRealmResponse>()
    expectTypeOf<Item>().not.toBeAny()
    expectTypeOf<Item>().not.toBeNever()
  })

  it("gives pages whose data is a list of the records", () => {
    const pages = iteratePages(getV2AuthenticationRealms, { client })
    type Page = ItemOf<typeof pages>

    expectTypeOf<Page["data"]>().toEqualTypeOf<AuthenticationRealmResponse[]>()
  })

  it("accepts getV2AuthenticationRealmsRealmIdUserAuthenticationInfo", () => {
    const records = iterateRecords(
      getV2AuthenticationRealmsRealmIdUserAuthenticationInfo,
      { client, path: { realmId: "realm" }, query: { sort: "created_at" } },
    )

    expectTypeOf<ItemOf<typeof records>>().not.toBeAny()
    expectTypeOf<ItemOf<typeof records>>().not.toBeNever()
  })

  it("takes the options of getV2AuthenticationRealms", () => {
    iterateRecords(getV2AuthenticationRealms, {
      client,
      query: { "page[limit]": 10, "page[offset]": 20 },
    })
    iteratePages(getV2AuthenticationRealms, {
      client,
      query: { "page[limit]": 10, "page[offset]": 20 },
    })

    iterateRecords(getV2AuthenticationRealms, {
      client,
      // @ts-expect-error
      query: { colour: "red" },
    })
    iterateRecords(getV2AuthenticationRealms, {
      client,
      // @ts-expect-error
      throwOnError: true,
    })
    iteratePages(getV2AuthenticationRealms, {
      client,
      // @ts-expect-error
      throwOnError: false,
    })
  })
})

describe("the functions that are refused", () => {
  it("refuses getV2AuthenticationRealmsRealmId, which has no page[offset]", () => {
    // @ts-expect-error
    iterateRecords(getV2AuthenticationRealmsRealmId, {
      client,
      path: { realmId: "realm" },
    })
    // @ts-expect-error
    iteratePages(getV2AuthenticationRealmsRealmId, {
      client,
      path: { realmId: "realm" },
    })
  })

  it("refuses a paged function whose data is not an array", () => {
    const readOneRecord = async (
      _options?: Parameters<typeof getV2AuthenticationRealms>[0],
    ): Promise<{ data?: { data?: AuthenticationRealmResponse } }> => ({})

    // @ts-expect-error
    iterateRecords(readOneRecord, { client })
    // @ts-expect-error
    iteratePages(readOneRecord, { client })
  })
})
