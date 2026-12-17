import { beforeEach, describe, expect, test, vi } from "vitest"

const sdk = vi.hoisted(() => ({
  listCustomApis: vi.fn(),
  getACustomEntry: vi.fn(),
  listCustomApiEntries: vi.fn(),
}))

vi.mock("@epcc-sdk/commerce-extensions", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@epcc-sdk/commerce-extensions")>()),
  client: { setConfig: vi.fn(), interceptors: { request: { use: vi.fn() } } },
  createACustomApiEntry: vi.fn(),
  deleteACustomEntry: vi.fn(),
  getACustomEntry: sdk.getACustomEntry,
  listCustomApiEntries: sdk.listCustomApiEntries,
  listCustomApis: sdk.listCustomApis,
}))

vi.mock("./server-credentials", () => ({
  getServerAccessToken: async () => "server-token",
}))

const networkFailure = {
  data: undefined,
  error: new TypeError("fetch failed"),
  response: undefined,
}

beforeEach(() => {
  vi.resetModules()
  sdk.listCustomApis.mockReset()
  sdk.getACustomEntry.mockReset()
  sdk.listCustomApiEntries.mockReset()
})

async function load() {
  return import("./commerce-extensions-store")
}

describe("resolveSavedListCustomApiId", () => {
  test("a failed lookup throws rather than reading as not provisioned", async () => {
    sdk.listCustomApis.mockResolvedValue(networkFailure)
    const { resolveSavedListCustomApiId } = await load()

    await expect(resolveSavedListCustomApiId()).rejects.toThrow()
  })

  test("a successful lookup with no match means not provisioned", async () => {
    sdk.listCustomApis.mockResolvedValue({ data: { data: [] } })
    const { resolveSavedListCustomApiId } = await load()

    expect(await resolveSavedListCustomApiId()).toBeUndefined()
  })
})

describe("entry store get", () => {
  test("a 404 means the entry does not exist", async () => {
    sdk.getACustomEntry.mockResolvedValue({
      data: undefined,
      error: { errors: [{ status: 404 }] },
      response: { status: 404 },
    })
    const { createSavedListEntryStore } = await load()

    expect(await createSavedListEntryStore("api-id").get("entry")).toBeNull()
  })

  test("any other failure throws rather than reading as not found", async () => {
    sdk.getACustomEntry.mockResolvedValue(networkFailure)
    const { createSavedListEntryStore } = await load()

    await expect(
      createSavedListEntryStore("api-id").get("entry"),
    ).rejects.toThrow()
  })
})

const savedEntry = (index: number) => ({
  id: `entry-${index}`,
  type: "saved_list_item_ext",
  account_id: "account-1",
  product_id: `product-${index}`,
  meta: {
    timestamps: {
      created_at: new Date(Date.UTC(2026, 0, 1, 0, 0, index)).toISOString(),
    },
  },
})

function entriesInPagesOf(entryCount: number) {
  sdk.listCustomApiEntries.mockImplementation(
    async ({ query }: { query: Record<string, number> }) => {
      const offset = query["page[offset]"]!
      const count = Math.max(
        0,
        Math.min(query["page[limit]"]!, entryCount - offset),
      )
      return {
        data: {
          data: Array.from({ length: count }, (_, i) =>
            savedEntry(offset + i),
          ),
        },
        error: undefined,
        response: { status: 200 },
      }
    },
  )
}

describe("entry store list", () => {
  test("reads more than 5,000 entries", async () => {
    entriesInPagesOf(5_250)
    const { createSavedListEntryStore } = await load()

    const entries = await createSavedListEntryStore("api-id").list(
      "eq(account_id,account-1)",
    )

    expect(entries).toHaveLength(5_250)
    expect(entries[0]).toEqual({
      id: "entry-5249",
      account_id: "account-1",
      product_id: "product-5249",
    })
  })

  test("gives the entry that was saved last first", async () => {
    entriesInPagesOf(3)
    const { createSavedListEntryStore } = await load()

    const entries = await createSavedListEntryStore("api-id").list(
      "eq(account_id,account-1)",
    )

    expect(entries.map((entry) => entry.id)).toEqual([
      "entry-2",
      "entry-1",
      "entry-0",
    ])
  })

  test("sorts by created_at so the read can pass the offset limit", async () => {
    entriesInPagesOf(3)
    const { createSavedListEntryStore } = await load()

    await createSavedListEntryStore("api-id").list("eq(account_id,account-1)")

    expect(sdk.listCustomApiEntries.mock.calls[0]![0]).toMatchObject({
      path: { "custom-api-id": "api-id" },
      query: { filter: "eq(account_id,account-1)", sort: "created_at" },
    })
  })

  test("a failed read throws rather than reading as an empty list", async () => {
    sdk.listCustomApiEntries.mockResolvedValue(networkFailure)
    const { createSavedListEntryStore } = await load()

    await expect(
      createSavedListEntryStore("api-id").list("eq(account_id,account-1)"),
    ).rejects.toThrow("Failed to read saved list entries")
  })
})
