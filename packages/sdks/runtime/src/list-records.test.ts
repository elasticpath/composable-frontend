import { describe, expect, it } from "vitest"
import { ListReadError } from "./errors"
import { iteratePages, iterateRecords } from "./list-records"

type Order = {
  id?: string
  created_at?: string | null
  meta?: { created_at?: string; timestamps?: { created_at?: string } }
}

type OrderPage = {
  data?: Order[]
  included?: { customers: string[] }
  meta?: { results?: { total?: number; total_method?: string } }
}

type ListOptions = {
  query?: {
    "page[limit]"?: number
    "page[offset]"?: number
    filter?: string | null
    sort?: string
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

function nullDataWith(results: {
  total?: number
  total_method?: string
}): ListResult {
  return {
    data: { data: null, meta: { results } } as unknown as OrderPage,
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

  it("gives no page when an empty list has null data and an exact total of 0", async () => {
    const { list, requests } = listThat(() => nullDataWith({ total: 0 }))

    expect(await collect(iteratePages(list))).toEqual([])
    expect(requests).toHaveLength(1)
  })

  it("ends at null data when the offset is at the exact total", async () => {
    const { list } = listThat((offset) =>
      offset === 0 ? pageOf(orders(2)) : nullDataWith({ total: 2 }),
    )

    expect(await collect(iterateRecords(list))).toEqual(orders(2))
  })

  it("ends at an empty page when the caller's first offset is past the exact total", async () => {
    const { list, offsets } = listThat(() =>
      pageOf([], { results: { total: 3 } }),
    )

    const read = await collect(
      iterateRecords(list, { query: { "page[offset]": 10 } }),
    )

    expect(read).toEqual([])
    expect(offsets()).toEqual([10])
  })

  it("ends at an empty page when the exact total went down during the read", async () => {
    const { list, offsets } = listThat((offset) =>
      offset === 0
        ? pageOf(orders(2), { results: { total: 3 } })
        : pageOf([], { results: { total: 2 } }),
    )

    expect(await collect(iterateRecords(list))).toEqual(orders(2))
    expect(offsets()).toEqual([0, 2])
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

  it.each([
    ["an empty page", () => pageOf([], { results: { total: 250 } })],
    ["an empty page with no total", () => pageOf([])],
    ["a repeated page", () => pageOf(orders(100), { results: { total: 250 } })],
  ])(
    "gives incomplete as the reason when the list ends below its exact total with %s",
    async (_description, lastPage: () => ListResult) => {
      const last = lastPage()
      const { list } = listThat((offset) =>
        offset === 0 ? pageOf(orders(100), { results: { total: 250 } }) : last,
      )
      const { read, error } = await readUntilError(
        iterateRecords(list, { query: { filter: "eq(status,paid)" } }),
      )

      expect(read).toEqual(orders(100))
      expect(error).toBeInstanceOf(ListReadError)
      expect(error).toMatchObject({
        reason: "incomplete",
        status: 200,
        body: last.data,
        offset: 100,
        filter: "eq(status,paid)",
      })
      expect(error.message).toBe(
        "The API reported 250 records, but the list ended after position 100.",
      )
    },
  )

  it.each([
    ["a higher exact total", { total: 101 }],
    [
      "a total that is a lower bound",
      { total: 0, total_method: "lower_bound" },
    ],
    ["no total", {}],
  ])("throws for null data with %s", async (_description, results) => {
    const { list } = listThat((offset) =>
      offset === 0 ? pageOf(orders(100)) : nullDataWith(results),
    )
    const { read, error } = await readUntilError(iterateRecords(list))

    expect(read).toEqual(orders(100))
    expect(error).toMatchObject({
      reason: "request_failed",
      status: 200,
      body: { data: null, meta: { results } },
      offset: 100,
    })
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

const refusedOffset = { errors: [{ status: "400", title: "Invalid offset" }] }

function createdAt(time: string, ...ids: string[]): Order[] {
  return ids.map((id) => ({ id, created_at: `2026-01-01T00:00:${time}Z` }))
}

function createdAtOf(order: Order): string | null | undefined {
  return (
    order.created_at ??
    order.meta?.created_at ??
    order.meta?.timestamps?.created_at
  )
}

function storeWithOffsetLimit(
  stored: Order[],
  {
    highestOffset,
    answerAfterContinuing,
  }: {
    highestOffset: number
    answerAfterContinuing?: (page: ListResult, offset: number) => ListResult
  },
) {
  const requests: string[] = []
  const list = async ({ query = {} }: ListOptions = {}) => {
    const offset = query["page[offset]"] ?? 0
    const limit = query["page[limit]"] ?? 25
    const filter = query.filter ?? ""
    requests.push(filter ? `${filter} at ${offset}` : `${offset}`)
    if (requests.length > 30) throw new Error("the read did not stop")
    if (offset > highestOffset) return failure(400, refusedOffset)

    const [, field, value] = /ge\((id|created_at),([^)]*)\)$/.exec(filter) ?? []
    const first = field
      ? stored.findIndex(
          (order) => (field === "id" ? order.id : createdAtOf(order)) === value,
        )
      : 0
    const matching = first < 0 ? [] : stored.slice(first)
    const page = pageOf(structuredClone(matching.slice(offset, offset + limit)))
    return field && answerAfterContinuing
      ? answerAfterContinuing(page, offset)
      : page
  }
  return { list, requests }
}

function ids(read: Order[]): Array<string | undefined> {
  return read.map((order) => order.id)
}

const byCreatedAt = { sort: "created_at", "page[limit]": 2 }

describe("reading past the offset limit", () => {
  it("continues from the last record each time the API refuses the next offset", async () => {
    const { list, requests } = storeWithOffsetLimit(
      [
        ...createdAt("01", "a"),
        ...createdAt("02", "b"),
        ...createdAt("03", "c"),
        ...createdAt("04", "d"),
        ...createdAt("05", "e"),
        ...createdAt("06", "f"),
        ...createdAt("07", "g"),
        ...createdAt("08", "h"),
      ],
      { highestOffset: 2 },
    )

    const read = await collect(iterateRecords(list, { query: byCreatedAt }))

    expect(ids(read)).toEqual(["a", "b", "c", "d", "e", "f", "g", "h"])
    expect(requests).toEqual([
      "0",
      "2",
      "4",
      "ge(created_at,2026-01-01T00:00:04Z) at 0",
      "ge(created_at,2026-01-01T00:00:04Z) at 2",
      "ge(created_at,2026-01-01T00:00:04Z) at 4",
      "ge(created_at,2026-01-01T00:00:07Z) at 0",
      "ge(created_at,2026-01-01T00:00:07Z) at 2",
    ])
  })

  it("continues by id when the list is sorted by id", async () => {
    const { list, requests } = storeWithOffsetLimit(orders(5), {
      highestOffset: 2,
    })

    const read = await collect(
      iterateRecords(list, { query: { sort: "id", "page[limit]": 2 } }),
    )

    expect(read).toEqual(orders(5))
    expect(requests).toContain("ge(id,order-4) at 0")
  })

  it("keeps the caller's filter in force and replaces only its own part when it continues again", async () => {
    const { list, requests } = storeWithOffsetLimit(
      [
        ...createdAt("01", "a"),
        ...createdAt("02", "b"),
        ...createdAt("03", "c"),
      ],
      { highestOffset: 1 },
    )

    await collect(
      iterateRecords(list, {
        query: { ...byCreatedAt, filter: "eq(status,paid)" },
      }),
    )

    expect(requests).toEqual([
      "eq(status,paid) at 0",
      "eq(status,paid) at 2",
      "eq(status,paid):ge(created_at,2026-01-01T00:00:02Z) at 0",
      "eq(status,paid):ge(created_at,2026-01-01T00:00:02Z) at 2",
      "eq(status,paid):ge(created_at,2026-01-01T00:00:03Z) at 0",
      "eq(status,paid):ge(created_at,2026-01-01T00:00:03Z) at 1",
    ])
  })

  it.each(["", null])(
    "sends no empty part for a filter of %j",
    async (filter) => {
      const { list, requests } = storeWithOffsetLimit(
        [
          ...createdAt("01", "a"),
          ...createdAt("02", "b"),
          ...createdAt("03", "c"),
        ],
        { highestOffset: 1 },
      )

      const read = await collect(
        iterateRecords(list, { query: { ...byCreatedAt, filter } }),
      )

      expect(ids(read)).toEqual(["a", "b", "c"])
      expect(requests).toContain("ge(created_at,2026-01-01T00:00:02Z) at 0")
    },
  )

  it.each([
    ["meta", (time: string) => ({ meta: { created_at: time } })],
    [
      "meta.timestamps",
      (time: string) => ({ meta: { timestamps: { created_at: time } } }),
    ],
  ])("finds created_at in %s", async (_place, at) => {
    const all = ["01", "02", "03", "04", "05"].map((second) => ({
      id: `order-${second}`,
      ...at(`2026-01-01T00:00:${second}Z`),
    }))
    const { list } = storeWithOffsetLimit(all, { highestOffset: 2 })

    expect(await collect(iterateRecords(list, { query: byCreatedAt }))).toEqual(
      all,
    )
  })

  it("gives each record once when the records of one created_at fill several pages on both sides of the limit", async () => {
    const { list } = storeWithOffsetLimit(
      [
        ...createdAt("01", "a", "b"),
        ...createdAt("02", "c", "d", "e", "f", "g"),
        ...createdAt("03", "h", "i"),
      ],
      { highestOffset: 4 },
    )

    const read = await collect(iterateRecords(list, { query: byCreatedAt }))

    expect(ids(read)).toEqual(["a", "b", "c", "d", "e", "f", "g", "h", "i"])
  })

  it("does not end when the first page after it continues repeats the page before it", async () => {
    const { list } = storeWithOffsetLimit(
      [
        ...createdAt("01", "a", "b"),
        ...createdAt("02", "c", "d"),
        ...createdAt("03", "e", "f"),
      ],
      { highestOffset: 2 },
    )

    const read = await collect(iterateRecords(list, { query: byCreatedAt }))

    expect(ids(read)).toEqual(["a", "b", "c", "d", "e", "f"])
  })

  it("leaves boundary records out of a page, keeps its included and meta, and gives no empty page", async () => {
    const extras = { included: { customers: ["x"] }, meta: {} }
    const { list } = storeWithOffsetLimit(
      [
        ...createdAt("01", "a"),
        ...createdAt("02", "b", "c", "d"),
        ...createdAt("03", "e", "f"),
      ],
      {
        highestOffset: 2,
        answerAfterContinuing: (page) =>
          ({ ...page, data: { ...page.data, ...extras } }) as ListResult,
      },
    )

    const pages = await collect(iteratePages(list, { query: byCreatedAt }))

    expect(pages).toEqual([
      { data: [...createdAt("01", "a"), ...createdAt("02", "b")] },
      { data: createdAt("02", "c", "d") },
      { data: createdAt("03", "e"), ...extras },
      { data: createdAt("03", "f"), ...extras },
    ])
  })

  it("continues from the records it received, not from a page that the caller changed", async () => {
    const { list } = storeWithOffsetLimit(
      [
        ...createdAt("01", "a"),
        ...createdAt("02", "b", "c"),
        ...createdAt("03", "d", "e"),
        ...createdAt("04", "f"),
      ],
      { highestOffset: 2 },
    )
    const read: Array<string | undefined> = []

    for await (const page of iteratePages(list, { query: byCreatedAt })) {
      read.push(...ids(page.data ?? []))
      for (const order of page.data ?? []) {
        order.id = "changed"
        order.created_at = "changed"
      }
      page.data?.splice(0)
    }

    expect(read).toEqual(["a", "b", "c", "d", "e", "f"])
  })

  it("uses the caller's first offset only before it continues", async () => {
    const { list, requests } = storeWithOffsetLimit(
      [
        ...createdAt("01", "a"),
        ...createdAt("02", "b"),
        ...createdAt("03", "c"),
        ...createdAt("04", "d"),
      ],
      { highestOffset: 1 },
    )

    const read = await collect(
      iterateRecords(list, { query: { ...byCreatedAt, "page[offset]": 1 } }),
    )

    expect(ids(read)).toEqual(["b", "c", "d"])
    expect(requests.slice(0, 3)).toEqual([
      "1",
      "3",
      "ge(created_at,2026-01-01T00:00:03Z) at 0",
    ])
  })

  it("stops at the total that the service reports for the rest of the list", async () => {
    const { list, requests } = storeWithOffsetLimit(
      [
        ...createdAt("01", "a"),
        ...createdAt("02", "b"),
        ...createdAt("03", "c"),
      ],
      {
        highestOffset: 1,
        answerAfterContinuing: (page) => {
          page.data!.meta = { results: { total: 2 } }
          return page
        },
      },
    )

    const read = await collect(iterateRecords(list, { query: byCreatedAt }))

    expect(ids(read)).toEqual(["a", "b", "c"])
    expect(requests).toHaveLength(3)
  })

  it("does not compare the rest of the list with the total that the service reported before it continued", async () => {
    const all = orders(6)
    const { list } = storeWithOffsetLimit(all, { highestOffset: 2 })
    const listWithTotalBeforeTheLimit = async (options?: ListOptions) => {
      const page = await list(options)
      if (page.data && !options?.query?.filter) {
        page.data.meta = { results: { total: 6 } }
      }
      return page
    }

    const read = await collect(
      iterateRecords(listWithTotalBeforeTheLimit, {
        query: { sort: "id", "page[limit]": 2 },
      }),
    )

    expect(read).toEqual(all)
  })

  it("reads a list to the end when the limit falls exactly at its end", async () => {
    const { list } = storeWithOffsetLimit(
      [
        ...createdAt("01", "a", "b"),
        ...createdAt("02", "c"),
        ...createdAt("03", "d"),
      ],
      { highestOffset: 2 },
    )

    const read = await collect(iterateRecords(list, { query: byCreatedAt }))

    expect(ids(read)).toEqual(["a", "b", "c", "d"])
  })

  it.each([
    ["more digits", ["01", "01.1", "01.12", "01.123456", "01.2", "02"]],
    ["less than a millisecond", ["01.1231", "01.1232", "01.12329", "01.1233"]],
    ["only trailing zeros", ["01", "01.0", "01.000", "02", "03"]],
  ])(
    "continues when the fractions of created_at differ by %s",
    async (_difference, times) => {
      const all = times.flatMap((time) => createdAt(time, `order-${time}`))
      const { list } = storeWithOffsetLimit(all, { highestOffset: 2 })

      expect(
        await collect(iterateRecords(list, { query: byCreatedAt })),
      ).toEqual(all)
    },
  )

  it("leaves out a boundary record whose created_at is the same time with other digits", async () => {
    const shared = [...createdAt("02", "b"), ...createdAt("02.00", "c")]
    const { list } = storeWithOffsetLimit(
      [...createdAt("01", "a"), ...shared],
      {
        highestOffset: 0,
        answerAfterContinuing: (_page, offset) =>
          pageOf([...shared, ...createdAt("03", "d")].slice(offset), {
            results: { total: 3 },
          }),
      },
    )

    const read = await collect(
      iterateRecords(list, { query: { ...byCreatedAt, "page[limit]": 3 } }),
    )

    expect(ids(read)).toEqual(["a", "b", "c", "d"])
  })

  it("leaves out only records that it gave with the created_at of the last record", async () => {
    const { list } = storeWithOffsetLimit(
      [...createdAt("01", "a", "b", "c"), ...createdAt("02", "d", "a")],
      { highestOffset: 2 },
    )

    const read = await collect(iterateRecords(list, { query: byCreatedAt }))

    expect(ids(read)).toEqual(["a", "b", "c", "d", "a"])
  })

  it("does not remove a record that the service repeats before the limit", async () => {
    const { list } = storeWithOffsetLimit(createdAt("01", "a", "b", "b"), {
      highestOffset: 9,
    })

    const read = await collect(iterateRecords(list, { query: byCreatedAt }))

    expect(ids(read)).toEqual(["a", "b", "b"])
  })

  it("compares created_at values that have different time zones", async () => {
    const all = [
      { id: "a", created_at: "2026-01-01T10:00:00Z" },
      { id: "b", created_at: "2026-01-01T09:30:00-01:00" },
      { id: "c", created_at: "2026-01-01T13:00:00+02:00" },
      { id: "d", created_at: "2026-01-01T11:30:00Z" },
    ]
    const { list } = storeWithOffsetLimit(all, { highestOffset: 1 })

    expect(await collect(iterateRecords(list, { query: byCreatedAt }))).toEqual(
      all,
    )
  })
})

describe("a list that cannot be read past the offset limit", () => {
  const limitReached = {
    reason: "offset_limit",
    status: 400,
    body: refusedOffset,
  }

  it.each([undefined, "-created_at", "-id", "name", "updated_at"])(
    "throws with a hint about the sort when the sort is %s",
    async (sort) => {
      const { list, requests } = storeWithOffsetLimit(orders(8), {
        highestOffset: 2,
      })
      const { read, error } = await readUntilError(
        iterateRecords(list, { query: { sort, "page[limit]": 2 } }),
      )

      expect(read).toEqual(orders(4))
      expect(error).toBeInstanceOf(ListReadError)
      expect(error).toMatchObject({ ...limitReached, offset: 4 })
      expect(error.message).toMatch(/sort by id or created_at/i)
      expect(requests).toEqual(["0", "2", "4"])
    },
  )

  it.each([
    ["created_at", [...createdAt("02", "a"), ...createdAt("01", "b")]],
    [
      "created_at",
      [...createdAt("01.1232", "a"), ...createdAt("01.1231", "b")],
    ],
    ["created_at", [...createdAt("01.1", "a"), ...createdAt("01", "b")]],
    ["id", [{ id: "b" }, { id: "a" }]],
  ])(
    "throws when the service ignored the sort by %s",
    async (sort, unordered) => {
      const { list, requests } = storeWithOffsetLimit(
        [...unordered, ...createdAt("09", "y", "z")],
        { highestOffset: 1 },
      )
      const { read, error } = await readUntilError(
        iterateRecords(list, { query: { sort, "page[limit]": 2 } }),
      )

      expect(read).toEqual(unordered)
      expect(error).toMatchObject({ ...limitReached, offset: 2 })
      expect(error.message).toContain("ascending order")
      expect(requests).toHaveLength(2)
    },
  )

  it("throws when the order was wrong on an earlier page", async () => {
    const { list } = storeWithOffsetLimit(
      [
        ...createdAt("03", "a", "b"),
        ...createdAt("01", "c"),
        ...createdAt("04", "d"),
        ...createdAt("05", "e"),
      ],
      { highestOffset: 2 },
    )
    const { read, error } = await readUntilError(
      iterateRecords(list, { query: byCreatedAt }),
    )

    expect(ids(read)).toEqual(["a", "b", "c", "d"])
    expect(error.message).toContain("ascending order")
  })

  it("reads an unordered list that ends before the limit", async () => {
    const all = [...createdAt("02", "a"), ...createdAt("01", "b"), { id: "c" }]
    const { list } = storeWithOffsetLimit(all, { highestOffset: 5 })

    expect(await collect(iterateRecords(list, { query: byCreatedAt }))).toEqual(
      all,
    )
  })

  it.each([
    ["every record", [], "0"],
    ["every record after the caller's first offset", createdAt("01", "x"), "1"],
  ])(
    "throws without another request when %s up to the limit has the same created_at",
    async (_which, before, firstOffset) => {
      const { list, requests } = storeWithOffsetLimit(
        [...before, ...createdAt("02", "a", "b", "c", "d", "e", "f")],
        { highestOffset: 3 },
      )
      const { read, error } = await readUntilError(
        iterateRecords(list, {
          query: { ...byCreatedAt, "page[offset]": Number(firstOffset) },
        }),
      )

      expect(ids(read)).toEqual(["a", "b", "c", "d"])
      expect(error).toMatchObject(limitReached)
      expect(error.message).toContain("the same created_at")
      expect(requests).toHaveLength(3)
    },
  )

  it("throws without a repeat when the records of one created_at fill the whole range after it continues", async () => {
    const { list } = storeWithOffsetLimit(
      [
        ...createdAt("01", "a", "b", "c"),
        ...createdAt("02", "d", "e", "f", "g", "h", "i"),
      ],
      { highestOffset: 2 },
    )
    const { read, error } = await readUntilError(
      iterateRecords(list, { query: byCreatedAt }),
    )

    expect(ids(read)).toEqual(["a", "b", "c", "d", "e", "f", "g"])
    expect(error).toMatchObject({ ...limitReached, offset: 4 })
    expect(error.message).toContain("the same created_at")
  })

  it.each([
    ["no id", { created_at: "2026-01-01T00:00:02Z" }, "has no id"],
    ["an empty id", { ...createdAt("02", "")[0] }, "has no id"],
    ["no created_at", { id: "b" }, "has no created_at"],
    ["a null created_at", { id: "b", created_at: null }, "has no created_at"],
    [
      "a created_at that is not a time",
      { id: "b", created_at: "yesterday" },
      "has no created_at",
    ],
  ])(
    "throws when the last record has %s",
    async (_description, last, message) => {
      const { list, requests } = storeWithOffsetLimit(
        [...createdAt("01", "a"), last, ...createdAt("03", "c", "d")],
        { highestOffset: 1 },
      )
      const { read, error } = await readUntilError(
        iterateRecords(list, { query: byCreatedAt }),
      )

      expect(read).toHaveLength(2)
      expect(error).toMatchObject({ ...limitReached, offset: 2 })
      expect(error.message).toContain(message)
      expect(requests).toHaveLength(2)
    },
  )
})

describe("a read that fails after it continues", () => {
  const all = [
    ...createdAt("01", "a"),
    ...createdAt("02", "b"),
    ...createdAt("03", "c"),
    ...createdAt("04", "d"),
    ...createdAt("05", "e"),
    ...createdAt("06", "f"),
  ]
  const query = { ...byCreatedAt, filter: "eq(status,paid)" }
  const filter = "eq(status,paid):ge(created_at,2026-01-01T00:00:04Z)"

  function readWhen(
    answerAfterContinuing: (page: ListResult, offset: number) => ListResult,
    stored = all,
  ) {
    const { list, requests } = storeWithOffsetLimit(stored, {
      highestOffset: 2,
      answerAfterContinuing,
    })
    return { read: readUntilError(iterateRecords(list, { query })), requests }
  }

  it("throws and does not try again when the API refuses the added filter", async () => {
    const body = { errors: [{ status: "400", title: "Invalid filter" }] }
    const { read, requests } = readWhen(() => failure(400, body))
    const result = await read

    expect(ids(result.read)).toEqual(["a", "b", "c", "d"])
    expect(result.error).toMatchObject({
      reason: "offset_limit",
      status: 400,
      body,
      offset: 0,
      filter,
    })
    expect(result.error.message).toContain(filter)
    expect(requests).toHaveLength(4)
  })

  it("gives the filter and offset to start again from when a request fails", async () => {
    const { read, requests } = readWhen((page, offset) =>
      offset === 2 ? failure(503, {}) : page,
    )
    const result = await read
    const { list } = storeWithOffsetLimit(all, { highestOffset: 3 })
    const rest = await collect(
      iterateRecords(list, {
        query: {
          ...query,
          filter: result.error.filter,
          "page[offset]": result.error.offset,
        },
      }),
    )

    expect(result.error).toMatchObject({
      reason: "request_failed",
      status: 503,
      offset: 2,
      filter,
    })
    expect(requests).toHaveLength(5)
    expect(ids([...result.read, ...rest])).toEqual(ids(all))
  })

  it("gives the caller's filter when a request fails before it continues", async () => {
    const { list } = listThat(() => failure(503, {}))
    const { error } = await readUntilError(iterateRecords(list, { query }))

    expect(error.filter).toBe("eq(status,paid)")
  })

  it("throws without a repeat when the service ignores the added filter", async () => {
    const { read, requests } = readWhen(() => pageOf(all.slice(0, 2)))
    const result = await read

    expect(ids(result.read)).toEqual(["a", "b", "c", "d"])
    expect(result.error).toMatchObject({
      reason: "offset_limit",
      status: 200,
      body: { data: all.slice(0, 2) },
      offset: 0,
      filter,
    })
    expect(requests).toHaveLength(4)
  })

  it("throws when the records lose their order after it continues", async () => {
    const { read } = readWhen((page, offset) =>
      offset === 2 ? pageOf(createdAt("01", "z")) : page,
    )
    const result = await read

    expect(ids(result.read)).toEqual(["a", "b", "c", "d", "e"])
    expect(result.error).toMatchObject({ reason: "offset_limit", offset: 2 })
    expect(result.error.message).toContain("ascending order")
  })

  it.each([
    ["an empty page", [], {}],
    ["only later records", createdAt("05", "e"), {}],
    ["only new records of that time", createdAt("04", "z"), { total: 1 }],
  ])(
    "throws when the last record does not come back and the API gives %s",
    async (_description, data, results) => {
      const { read } = readWhen((_page, offset) =>
        pageOf(offset === 0 ? data : [], { results }),
      )
      const result = await read

      expect(ids(result.read).slice(0, 4)).toEqual(["a", "b", "c", "d"])
      expect(result.error).toMatchObject({ reason: "offset_limit", filter })
      expect(result.error.message).toContain("did not come back")
    },
  )

  it("gives incomplete as the reason when the rest of the list ends below its exact total", async () => {
    const lastPage = { data: [], meta: { results: { total: 3 } } }
    const { read } = readWhen((page, offset) =>
      offset === 2 ? pageOf(lastPage.data, lastPage.meta) : page,
    )
    const result = await read

    expect(ids(result.read)).toEqual(["a", "b", "c", "d", "e"])
    expect(result.error).toMatchObject({
      reason: "incomplete",
      status: 200,
      body: lastPage,
      offset: 2,
      filter,
    })
    expect(result.error.message).toContain("reported 3 records")
    expect(result.error.message).toContain("position 2")
  })

  it("throws when a later record cannot be compared with the last one", async () => {
    const { read } = readWhen((page, offset) =>
      offset === 2 ? pageOf([{ id: "z" }]) : page,
    )
    const result = await read

    expect(ids(result.read)).toEqual(["a", "b", "c", "d", "e"])
    expect(result.error.message).toContain("has no created_at")
  })
})
