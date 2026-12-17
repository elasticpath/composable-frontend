import { describe, expectTypeOf, it } from "vitest"
import {
  client,
  getV2Accounts,
  getV2AccountsAccountId,
  getV2AccountsAccountIdAccountMemberships,
  iteratePages,
  iterateRecords,
} from "./index"
import type { AccountResponse } from "./index"

type ItemOf<T> = T extends AsyncGenerator<infer Item> ? Item : never

describe("the types that come from the list function", () => {
  it("gives the record type of getV2Accounts", () => {
    const records = iterateRecords(getV2Accounts, { client })
    type Item = ItemOf<typeof records>

    expectTypeOf<Item>().toMatchTypeOf<AccountResponse>()
    expectTypeOf<Item>().not.toBeAny()
    expectTypeOf<Item>().not.toBeNever()
  })

  it("gives pages whose data is a list of the records", () => {
    const pages = iteratePages(getV2Accounts, { client })
    type Page = ItemOf<typeof pages>

    expectTypeOf<Page["data"]>().toMatchTypeOf<AccountResponse[]>()
  })

  it("accepts getV2AccountsAccountIdAccountMemberships", () => {
    const records = iterateRecords(getV2AccountsAccountIdAccountMemberships, {
      client,
      path: { accountID: "account" },
    })

    expectTypeOf<ItemOf<typeof records>>().not.toBeAny()
    expectTypeOf<ItemOf<typeof records>>().not.toBeNever()
  })

  it("takes the options of getV2Accounts", () => {
    iterateRecords(getV2Accounts, {
      client,
      query: {
        sort: "created_at",
        "page[limit]": 10,
        "page[offset]": 20,
        filter: "eq(name,x)",
      },
    })
    iteratePages(getV2Accounts, {
      client,
      query: {
        sort: "created_at",
        "page[limit]": 10,
        "page[offset]": 20,
        filter: "eq(name,x)",
      },
    })

    iterateRecords(getV2Accounts, {
      client,
      // @ts-expect-error
      query: { colour: "red" },
    })
    iterateRecords(getV2Accounts, {
      client,
      // @ts-expect-error
      throwOnError: true,
    })
    iteratePages(getV2Accounts, {
      client,
      // @ts-expect-error
      throwOnError: false,
    })
  })
})

describe("the functions that are refused", () => {
  it("refuses getV2AccountsAccountId, which has no page[offset]", () => {
    // @ts-expect-error
    iterateRecords(getV2AccountsAccountId, {
      client,
      path: { accountID: "account" },
    })
    // @ts-expect-error
    iteratePages(getV2AccountsAccountId, {
      client,
      path: { accountID: "account" },
    })
  })

  it("refuses a paged function whose data is not an array", () => {
    const readOneRecord = async (
      _options?: Parameters<typeof getV2Accounts>[0],
    ): Promise<{ data?: { data?: AccountResponse } }> => ({})

    // @ts-expect-error
    iterateRecords(readOneRecord, { client })
    // @ts-expect-error
    iteratePages(readOneRecord, { client })
  })
})
