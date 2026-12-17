import { describe, expectTypeOf, it } from "vitest"
import {
  client,
  getV2AccountAddress,
  getV2AccountAddresses,
  iteratePages,
  iterateRecords,
} from "./index"
import type { AccountAddressResponse } from "./index"

type ItemOf<T> = T extends AsyncGenerator<infer Item> ? Item : never

describe("the types that come from the list function", () => {
  it("gives the record type of getV2AccountAddresses", () => {
    const records = iterateRecords(getV2AccountAddresses, {
      client,
      path: { accountID: "account" },
    })
    type Item = ItemOf<typeof records>

    expectTypeOf<Item>().toEqualTypeOf<AccountAddressResponse>()
    expectTypeOf<Item>().not.toBeAny()
    expectTypeOf<Item>().not.toBeNever()
  })

  it("gives pages whose data is a list of the records", () => {
    const pages = iteratePages(getV2AccountAddresses, {
      client,
      path: { accountID: "account" },
    })
    type Page = ItemOf<typeof pages>

    expectTypeOf<Page["data"]>().toEqualTypeOf<AccountAddressResponse[]>()
  })

  it("takes the options of getV2AccountAddresses", () => {
    iterateRecords(getV2AccountAddresses, {
      client,
      path: { accountID: "account" },
      query: { "page[limit]": 10, "page[offset]": 20 },
    })
    iteratePages(getV2AccountAddresses, {
      client,
      path: { accountID: "account" },
      query: { "page[limit]": 10, "page[offset]": 20 },
    })

    iterateRecords(getV2AccountAddresses, {
      client,
      path: { accountID: "account" },
      // @ts-expect-error
      query: { colour: "red" },
    })
    iterateRecords(getV2AccountAddresses, {
      client,
      path: { accountID: "account" },
      // @ts-expect-error
      throwOnError: true,
    })
    iteratePages(getV2AccountAddresses, {
      client,
      path: { accountID: "account" },
      // @ts-expect-error
      throwOnError: false,
    })
  })
})

describe("the functions that are refused", () => {
  it("refuses getV2AccountAddress, which has no page[offset]", () => {
    // @ts-expect-error
    iterateRecords(getV2AccountAddress, {
      client,
      path: { accountID: "account", addressID: "address" },
    })
    // @ts-expect-error
    iteratePages(getV2AccountAddress, {
      client,
      path: { accountID: "account", addressID: "address" },
    })
  })

  it("refuses a paged function whose data is not an array", () => {
    const readOneRecord = async (
      _options?: Parameters<typeof getV2AccountAddresses>[0],
    ): Promise<{ data?: { data?: AccountAddressResponse } }> => ({})

    // @ts-expect-error
    iterateRecords(readOneRecord, { client, path: { accountID: "account" } })
    // @ts-expect-error
    iteratePages(readOneRecord, { client, path: { accountID: "account" } })
  })
})
