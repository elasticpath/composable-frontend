import { ListReadError } from "./errors"

type ListFunction = (options: never) => Promise<{ data?: unknown }>

type OptionsOf<List extends ListFunction> = NonNullable<Parameters<List>[0]>

type QueryOf<List extends ListFunction> = OptionsOf<List> extends {
  query?: infer Query
}
  ? NonNullable<Query>
  : never

type BodyOf<List extends ListFunction> = NonNullable<
  Awaited<ReturnType<List>>["data"]
>

type DataOf<Body> = Body extends { data?: infer Data }
  ? NonNullable<Data>
  : never

type PagedListFunction<List extends ListFunction> = [QueryOf<List>] extends [
  never,
]
  ? "This function has no page[offset] query parameter"
  : "page[offset]" extends keyof QueryOf<List>
  ? [DataOf<BodyOf<List>>] extends [ReadonlyArray<unknown>]
    ? List
    : "The data of this function is not an array"
  : "This function has no page[offset] query parameter"

type ListArguments<List extends ListFunction> =
  undefined extends Parameters<List>[0]
    ? [options?: Omit<OptionsOf<List>, "throwOnError">]
    : [options: Omit<OptionsOf<List>, "throwOnError">]

export type ListPage<List extends ListFunction> = BodyOf<List> & {
  data: DataOf<BodyOf<List>>
}

export type ListRecord<List extends ListFunction> = DataOf<
  BodyOf<List>
> extends ReadonlyArray<infer Item>
  ? Item
  : never

const DEFAULT_PAGE_LIMIT = 100

const ERRORS_RETURNED_WITH_THEIR_RESPONSE = {
  responseStyle: "fields",
  throwOnError: false,
}

type UntypedOptions = { query?: Record<string, unknown> }

type UntypedPage = {
  data: unknown[]
  meta?: { results?: { total?: number; total_method?: string } }
}

type UntypedResult = {
  data?: { data?: unknown }
  error?: unknown
  response?: Response
}

type UntypedList = (options: UntypedOptions) => Promise<UntypedResult>

function hasRecords(page: UntypedResult["data"]): page is UntypedPage {
  return Array.isArray(page?.data)
}

function exactTotal(page: UntypedPage): number {
  const { total, total_method = "exact" } = page.meta?.results ?? {}
  return typeof total === "number" && total_method === "exact"
    ? total
    : Infinity
}

function recordsInAnyOrder(page: UntypedPage): string {
  return page.data
    .map((record) => JSON.stringify(record))
    .sort()
    .join()
}

async function call(
  list: UntypedList,
  options: UntypedOptions,
): Promise<UntypedResult> {
  try {
    return await list(options)
  } catch (error) {
    return { error }
  }
}

function readError(
  offset: number,
  isFirstPage: boolean,
  { data, error, response }: UntypedResult,
): ListReadError {
  const status = response?.status ?? 0
  const at = `page[offset] ${offset}`

  if (error === undefined) {
    return new ListReadError(`The response at ${at} has no data array.`, {
      reason: "request_failed",
      status,
      body: data,
      offset,
    })
  }
  if (status === 400 && !isFirstPage) {
    return new ListReadError(
      `The API refused ${at}, so the rest of the list was not read.`,
      { reason: "offset_limit", status, body: error, offset },
    )
  }
  if (error instanceof Error) {
    return new ListReadError(`The request for ${at} failed. ${error.message}`, {
      reason: "request_failed",
      status,
      body: undefined,
      offset,
      cause: error,
    })
  }
  return new ListReadError(
    `The request for ${at} failed with status ${status}.`,
    { reason: "request_failed", status, body: error, offset },
  )
}

async function* readPages(
  list: UntypedList,
  options: UntypedOptions = {},
): AsyncGenerator<UntypedPage, void, undefined> {
  const limit = Number(options.query?.["page[limit]"] ?? DEFAULT_PAGE_LIMIT)
  if (!(limit >= 1)) {
    throw new RangeError(`page[limit] must be 1 or more. Received ${limit}.`)
  }

  let offset = Number(options.query?.["page[offset]"] ?? 0)
  let previousRecords: string | undefined

  while (true) {
    const result = await call(list, {
      ...options,
      ...ERRORS_RETURNED_WITH_THEIR_RESPONSE,
      query: {
        ...options.query,
        "page[limit]": limit,
        "page[offset]": offset,
      },
    })
    const page = result.data
    if (result.error !== undefined || !hasRecords(page)) {
      throw readError(offset, previousRecords === undefined, result)
    }

    const records = recordsInAnyOrder(page)
    if (page.data.length === 0 || records === previousRecords) return

    previousRecords = records
    offset += page.data.length
    const total = exactTotal(page)
    yield page
    if (offset >= total) return
  }
}

export function iteratePages<List extends ListFunction>(
  list: List & PagedListFunction<List>,
  ...[options]: ListArguments<List>
): AsyncGenerator<ListPage<List>, void, undefined> {
  return readPages(list as unknown as UntypedList, options) as AsyncGenerator<
    ListPage<List>,
    void,
    undefined
  >
}

export async function* iterateRecords<List extends ListFunction>(
  list: List & PagedListFunction<List>,
  ...[options]: ListArguments<List>
): AsyncGenerator<ListRecord<List>, void, undefined> {
  for await (const page of readPages(list as unknown as UntypedList, options)) {
    yield* page.data as ListRecord<List>[]
  }
}
