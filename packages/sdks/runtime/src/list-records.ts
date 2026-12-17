import {
  createPosition,
  sortFieldToContinueBy,
  textOrUndefined,
} from "./continuation"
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

const REFUSED_OFFSET_STATUS = 400

const ERRORS_RETURNED_WITH_THEIR_RESPONSE = {
  responseStyle: "fields",
  throwOnError: false,
}

type PageRequest = { offset: number; filter: string | undefined }

type UntypedOptions = { query?: Record<string, unknown> }

type UntypedBody = {
  data?: unknown
  meta?: { results?: { total?: number; total_method?: string } }
}

type UntypedPage = UntypedBody & { data: unknown[] }

type UntypedResult = {
  data?: UntypedBody
  error?: unknown
  response?: Response
}

type UntypedList = (options: UntypedOptions) => Promise<UntypedResult>

function hasDataArray(body: UntypedBody | undefined): body is UntypedPage {
  return Array.isArray(body?.data)
}

function exactTotal(body: UntypedBody | undefined): number | undefined {
  const { total, total_method = "exact" } = body?.meta?.results ?? {}
  return typeof total === "number" && total_method === "exact"
    ? total
    : undefined
}

function withNullDataAsEmptyWhenNothingIsLeft(
  body: UntypedBody | undefined,
  offset: number,
): UntypedBody | undefined {
  return body?.data === null && offset >= (exactTotal(body) ?? Infinity)
    ? { ...body, data: [] }
    : body
}

function recordsInAnyOrder(page: UntypedPage): string {
  return page.data
    .map((record) => JSON.stringify(record))
    .sort()
    .join()
}

async function requestWithErrorReturned(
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
  { offset, filter }: PageRequest,
  { data, error, response }: UntypedResult,
): ListReadError {
  const status = response?.status ?? 0
  const at = `page[offset] ${offset}`
  const failed = { reason: "request_failed", status, offset, filter } as const

  if (error === undefined) {
    return new ListReadError(`The response at ${at} has no data array.`, {
      ...failed,
      body: data,
    })
  }
  if (error instanceof Error) {
    return new ListReadError(`The request for ${at} failed. ${error.message}`, {
      ...failed,
      body: undefined,
      cause: error,
    })
  }
  return new ListReadError(
    `The request for ${at} failed with status ${status}.`,
    { ...failed, body: error },
  )
}

function endedBelowTotalError(
  { offset, filter }: PageRequest,
  { data, response }: UntypedResult,
  total: number,
): ListReadError {
  return new ListReadError(
    `The API reported ${total} records, but the list ended after position ${offset}.`,
    {
      reason: "request_failed",
      status: response?.status ?? 0,
      body: data,
      offset,
      filter,
    },
  )
}

function offsetLimitError(
  { offset, filter }: PageRequest,
  { data, error, response }: UntypedResult,
  explanation: string,
): ListReadError {
  return new ListReadError(
    `The API refused a page[offset] above its limit, so the rest of the list was not read. ${explanation}`,
    {
      reason: "offset_limit",
      status: response?.status ?? 0,
      body: error ?? data,
      offset,
      filter,
    },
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

  const callerFilter = textOrUndefined(options.query?.filter)
  const sortField = sortFieldToContinueBy(options.query?.sort)
  const position = sortField && createPosition(sortField)
  let request: PageRequest = {
    offset: Number(options.query?.["page[offset]"] ?? 0),
    filter: callerFilter,
  }
  let hasContinued = false
  let previousRecords: string | undefined
  let latestExactTotal = 0

  while (true) {
    const result = await requestWithErrorReturned(list, {
      ...options,
      ...ERRORS_RETURNED_WITH_THEIR_RESPONSE,
      query: {
        ...options.query,
        ...(hasContinued ? { filter: request.filter } : {}),
        "page[limit]": limit,
        "page[offset]": request.offset,
      },
    })
    const page = withNullDataAsEmptyWhenNothingIsLeft(
      result.data,
      request.offset,
    )

    if (result.error !== undefined || !hasDataArray(page)) {
      const isFirstPage = previousRecords === undefined
      if (
        result.response?.status !== REFUSED_OFFSET_STATUS ||
        (isFirstPage && !hasContinued)
      ) {
        throw readError(request, result)
      }
      if (isFirstPage) {
        const explanation = `It also refused the filter ${request.filter}, which asks for the rest.`
        throw offsetLimitError(request, result, explanation)
      }
      if (!position) {
        const explanation =
          "If the list supports it, sort by id or created_at to read past the limit."
        throw offsetLimitError(request, result, explanation)
      }
      const problem = position.problemWithContinuing()
      if (problem) throw offsetLimitError(request, result, problem)

      const rest = position.continueFromLastRecord()
      request = {
        offset: 0,
        filter: callerFilter ? `${callerFilter}:${rest}` : rest,
      }
      hasContinued = true
      previousRecords = undefined
      latestExactTotal = 0
      continue
    }

    const records = recordsInAnyOrder(page)
    const isPastTheEnd = page.data.length === 0 || records === previousRecords
    const data = isPastTheEnd
      ? []
      : position?.advanceAndKeepNew(page.data) ?? page.data
    const nextOffset = request.offset + page.data.length
    const isEnd = isPastTheEnd || nextOffset >= (exactTotal(page) ?? Infinity)
    latestExactTotal = exactTotal(page) ?? latestExactTotal
    if (isPastTheEnd && request.offset < latestExactTotal) {
      throw endedBelowTotalError(request, result, latestExactTotal)
    }
    if (position && hasContinued) {
      const problem = isEnd ? position.problemAtEnd() : position.problemSoFar()
      if (problem) throw offsetLimitError(request, result, problem)
    }

    if (data.length > 0) yield { ...page, data }
    if (isEnd) return
    previousRecords = records
    request = { ...request, offset: nextOffset }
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
