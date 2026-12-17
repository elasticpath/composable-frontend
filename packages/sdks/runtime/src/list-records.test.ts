import { describe, expect, it } from "vitest"
import { ListReadError } from "./errors"
import { iteratePages, iterateRecords } from "./list-records"

type Order = { id: string }

type OrderPage = {
  data?: Order[]
  meta?: { results?: { total?: number; total_method?: string } }
}

type ListOptions = {
  query?: {
    "page[limit]"?: number
    "page[offset]"?: number
    filter?: string
  }
  headers?: Record<string, string>
  throwOnError?: boolean
}

type ListResult =
  | { data: OrderPage; error: undefined; response?: Response }
  | { data: undefined; error: unknown; response?: Response }

function orders(count: number): Order[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `order-${index + 1}`,
  }))
}

function pageOf(data: Order[], meta?: OrderPage["meta"]): ListResult {
  return {
    data: { data, ...(meta ? { meta } : {}) },
    error: undefined,
    response: new Response(null, { status: 200 }),
  }
}

function listThat(answer: (offset: number, limit: number) => ListResult) {
  const requests: ListOptions[] = []
  const list = async (options?: ListOptions): Promise<ListResult> => {
    requests.push(options ?? {})
    if (requests.length > 20) throw new Error("the read did not stop")
    return answer(
      options?.query?.["page[offset]"] ?? 0,
      options?.query?.["page[limit]"] ?? 25,
    )
  }
  const offsets = () => requests.map((r) => r.query?.["page[offset]"])
  return { list, requests, offsets }
}

function failure(status: number, error: unknown): ListResult {
  return { data: undefined, error, response: new Response(null, { status }) }
}

async function readUntilError<T>(source: AsyncIterable<T>) {
  const read: T[] = []
  try {
    for await (const item of source) read.push(item)
  } catch (error) {
    return { read, error: error as ListReadError }
  }
  throw new Error("the read ended without an error")
}

async function collect<T>(source: AsyncIterable<T>): Promise<T[]> {
  const collected: T[] = []
  for await (const item of source) collected.push(item)
  return collected
}

describe("reading a list to the end", () => {
  it("gives every record in order and stops at an empty page", async () => {
    const all = orders(250)
    const { list, offsets } = listThat((offset, limit) =>
      pageOf(all.slice(offset, offset + limit)),
    )

    expect(await collect(iterateRecords(list))).toEqual(all)
    expect(offsets()).toEqual([0, 100, 200, 250])
  })

  it("moves on by the records received when the service reduces the page size", async () => {
    const all = orders(120)
    const { list, offsets } = listThat((offset, limit) =>
      pageOf(all.slice(offset, offset + Math.min(limit, 50))),
    )

    expect(await collect(iterateRecords(list))).toEqual(all)
    expect(offsets()).toEqual([0, 50, 100, 120])
  })

  it.each([undefined, "exact"])(
    "stops without an extra request when the offset reaches the total (total_method %s)",
    async (total_method) => {
      const all = orders(200)
      const { list, offsets } = listThat((offset, limit) =>
        pageOf(all.slice(offset, offset + limit), {
          results: { total: 200, ...(total_method ? { total_method } : {}) },
        }),
      )

      expect(await collect(iterateRecords(list))).toEqual(all)
      expect(offsets()).toEqual([0, 100])
    },
  )

  it.each(["lower_bound", "observed"])(
    "reads past a total that the service reports as %s",
    async (total_method) => {
      const all = orders(250)
      const { list, offsets } = listThat((offset, limit) =>
        pageOf(all.slice(offset, offset + limit), {
          results: { total: 100, total_method },
        }),
      )

      expect(await collect(iterateRecords(list))).toEqual(all)
      expect(offsets()).toEqual([0, 100, 200, 250])
    },
  )

  it("reads to the end when the total is null", async () => {
    const all = orders(150)
    const { list } = listThat((offset, limit) =>
      pageOf(all.slice(offset, offset + limit), {
        results: { total: null as unknown as number },
      }),
    )

    expect(await collect(iterateRecords(list))).toEqual(all)
  })

  it("does not use links or meta.page to find the end", async () => {
    const all = orders(150)
    const { list, offsets } = listThat((offset, limit) => {
      const page = pageOf(all.slice(offset, offset + limit))
      Object.assign(page.data!, {
        links: { next: offset === 0 ? null : "https://example.com/next" },
        meta: { page: { total: 1, current: 1, limit, offset } },
      })
      return page
    })

    expect(await collect(iterateRecords(list))).toEqual(all)
    expect(offsets()).toEqual([0, 100, 150])
  })

  it("stops at a repeated page from a list that ignores paging, and gives that page once", async () => {
    const all = orders(3)
    const { list, requests } = listThat(() => pageOf(all))

    expect(await collect(iteratePages(list))).toEqual([{ data: all }])
    expect(requests).toHaveLength(2)
  })

  it("stops at a repeated page when only its links differ", async () => {
    const all = orders(3)
    const { list, requests } = listThat((offset) => {
      const page = pageOf(all)
      Object.assign(page.data!, { links: { current: `?offset=${offset}` } })
      return page
    })

    expect(await collect(iterateRecords(list))).toEqual(all)
    expect(requests).toHaveLength(2)
  })

  it("stops at a repeated page when its records come in another order", async () => {
    const all = orders(3)
    const { list, requests } = listThat((offset) =>
      pageOf(offset === 0 ? all : [...all].reverse()),
    )

    expect(await collect(iterateRecords(list))).toEqual(all)
    expect(requests).toHaveLength(2)
  })

  it("reads the same list when the caller changes a page that it received", async () => {
    const all = orders(250)
    const { list, offsets } = listThat((offset, limit) =>
      pageOf(all.slice(offset, offset + limit)),
    )

    for await (const page of iteratePages(list)) page.data?.splice(0)

    expect(offsets()).toEqual([0, 100, 200, 250])
  })

  it("stops at a repeated page that the caller changed", async () => {
    const { list, requests } = listThat(() => pageOf(orders(3)))

    for await (const page of iteratePages(list)) {
      if (requests.length > 2) break
      page.data?.reverse()
    }

    expect(requests).toHaveLength(2)
  })

  it("gives no page for an empty list", async () => {
    const { list } = listThat(() => pageOf([], { results: { total: 0 } }))

    expect(await collect(iteratePages(list))).toEqual([])
  })
})

describe("the caller's options", () => {
  it("asks for 100 records a page from offset 0 when the caller sets neither", async () => {
    const { list, requests } = listThat(() => pageOf([]))

    await collect(iterateRecords(list))

    expect(requests.map((r) => r.query)).toEqual([
      { "page[limit]": 100, "page[offset]": 0 },
    ])
  })

  it("uses the caller's page size and first offset", async () => {
    const all = orders(45)
    const { list, requests } = listThat((offset, limit) =>
      pageOf(all.slice(offset, offset + limit)),
    )

    const read = await collect(
      iterateRecords(list, {
        query: { "page[limit]": 10, "page[offset]": 30 },
      }),
    )

    expect(read).toEqual(all.slice(30))
    expect(requests.map((r) => r.query)).toEqual([
      { "page[limit]": 10, "page[offset]": 30 },
      { "page[limit]": 10, "page[offset]": 40 },
      { "page[limit]": 10, "page[offset]": 45 },
    ])
  })

  it("sends the other options with every request and leaves the caller's object as it was", async () => {
    const all = orders(3)
    const { list, requests } = listThat((offset, limit) =>
      pageOf(all.slice(offset, offset + limit)),
    )
    const options = {
      headers: { "X-Trace": "1" },
      query: { filter: "eq(status,paid)", "page[limit]": 2 },
    }

    await collect(iterateRecords(list, options))

    expect(requests).toHaveLength(3)
    for (const request of requests) {
      expect(request.headers).toEqual({ "X-Trace": "1" })
      expect(request.query?.filter).toBe("eq(status,paid)")
    }
    expect(options).toEqual({
      headers: { "X-Trace": "1" },
      query: { filter: "eq(status,paid)", "page[limit]": 2 },
    })
  })

  it("accepts paging parameters that the list function types as strings", async () => {
    const all = orders(5)
    const offsets: string[] = []
    const list = async (options?: {
      query?: { "page[limit]"?: string; "page[offset]"?: string }
    }) => {
      const offset = Number(options?.query?.["page[offset]"])
      offsets.push(String(options?.query?.["page[offset]"]))
      return pageOf(
        all.slice(offset, offset + Number(options?.query?.["page[limit]"])),
      )
    }

    const read = await collect(
      iterateRecords(list, {
        query: { "page[limit]": "2", "page[offset]": "1" },
      }),
    )

    expect(read).toEqual(all.slice(1))
    expect(offsets).toEqual(["1", "3", "5"])
  })

  it.each([0, -1, 0.5, Number.NaN])(
    "throws a RangeError before any request for a page size of %s",
    async (limit) => {
      const { list, requests } = listThat(() => pageOf([]))

      await expect(
        collect(iterateRecords(list, { query: { "page[limit]": limit } })),
      ).rejects.toThrow(RangeError)
      expect(requests).toEqual([])
    },
  )
})

describe("requests follow the loop", () => {
  it("makes no request before the loop starts", () => {
    const { list, requests } = listThat(() => pageOf(orders(1)))

    iteratePages(list)
    iterateRecords(list)

    expect(requests).toEqual([])
  })

  it("asks for the next page only after the last record of the page before it", async () => {
    const all = orders(4)
    const { list, requests } = listThat((offset, limit) =>
      pageOf(all.slice(offset, offset + limit), { results: { total: 4 } }),
    )
    const requestsSeenAtEachRecord: number[] = []

    for await (const _ of iterateRecords(list, {
      query: { "page[limit]": 2 },
    })) {
      requestsSeenAtEachRecord.push(requests.length)
    }

    expect(requestsSeenAtEachRecord).toEqual([1, 1, 2, 2])
  })

  it("makes no more requests after break", async () => {
    const { list, requests } = listThat((offset) =>
      pageOf([{ id: `order-${offset}` }]),
    )

    for await (const _ of iterateRecords(list)) break
    for await (const _ of iteratePages(list)) break

    expect(requests).toHaveLength(2)
  })
})

describe("a read that fails", () => {
  const cause = new TypeError("fetch failed")

  it("throws a ListReadError with the status, the error body and the offset, after the records already read", async () => {
    const all = orders(200)
    const body = { errors: [{ status: "503", title: "Unavailable" }] }
    const { list } = listThat((offset, limit) =>
      offset < 200
        ? pageOf(all.slice(offset, offset + limit))
        : failure(503, body),
    )
    const { read, error } = await readUntilError(iterateRecords(list))

    expect(read).toEqual(all)
    expect(error).toBeInstanceOf(ListReadError)
    expect(error).toMatchObject({
      name: "ListReadError",
      reason: "request_failed",
      status: 503,
      body,
      offset: 200,
    })
  })

  it("gives the offset limit as the reason for a 400 after a page was read", async () => {
    const all = orders(500)
    const body = { errors: [{ status: "400", title: "Invalid offset" }] }
    const { list } = listThat((offset, limit) =>
      offset <= 200
        ? pageOf(all.slice(offset, offset + limit))
        : failure(400, body),
    )
    const { read, error } = await readUntilError(iterateRecords(list))

    expect(read).toEqual(all.slice(0, 300))
    expect(error).toMatchObject({
      reason: "offset_limit",
      status: 400,
      body,
      offset: 300,
    })
  })

  it("gives a failed request as the reason for a 400 on the first page", async () => {
    const { list } = listThat(() => failure(400, { errors: [] }))
    const { error } = await readUntilError(iterateRecords(list))

    expect(error).toMatchObject({
      reason: "request_failed",
      status: 400,
      offset: 0,
    })
  })

  it.each([
    ["no data", {}],
    ["null data", { data: null }],
    ["data that is not an array", { data: { id: "order-1" } }],
    ["no body", undefined],
  ])("throws for a successful response with %s", async (_description, body) => {
    const all = orders(100)
    const { list } = listThat((offset) =>
      offset === 0
        ? pageOf(all)
        : ({
            data: body,
            error: undefined,
            response: new Response(null, { status: 200 }),
          } as ListResult),
    )
    const { read, error } = await readUntilError(iterateRecords(list))

    expect(read).toEqual(all)
    expect(error).toBeInstanceOf(ListReadError)
    expect(error).toMatchObject({
      reason: "request_failed",
      status: 200,
      offset: 100,
    })
    expect(error.body).toEqual(body)
  })

  it("gives the cause and status 0 when no response arrived", async () => {
    const { list } = listThat(() => ({ data: undefined, error: cause }))
    const { error } = await readUntilError(iterateRecords(list))

    expect(error).toBeInstanceOf(ListReadError)
    expect(error).toMatchObject({
      reason: "request_failed",
      status: 0,
      body: undefined,
      offset: 0,
    })
    expect(error.cause).toBe(cause)
  })

  it.each([
    [
      "throws",
      () => {
        throw cause
      },
    ],
    ["rejects", () => Promise.reject(cause)],
  ])(
    "gives the cause when the list function %s",
    async (_how, list: (options?: ListOptions) => Promise<ListResult>) => {
      const { error } = await readUntilError(iterateRecords(list))

      expect(error).toBeInstanceOf(ListReadError)
      expect(error).toMatchObject({ reason: "request_failed", status: 0 })
      expect(error.cause).toBe(cause)
    },
  )
})
