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

type SortField = "id" | "created_at"

type UntypedRecord =
  | {
      id?: unknown
      created_at?: unknown
      meta?: { created_at?: unknown; timestamps?: { created_at?: unknown } }
    }
  | undefined

type PageRequest = { offset: number; filter: string | undefined }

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

function sortFieldToContinueBy(sort: unknown): SortField | undefined {
  return sort === "id" || sort === "created_at" ? sort : undefined
}

function textOrUndefined(value: unknown): string | undefined {
  return typeof value === "string" && value !== "" ? value : undefined
}

function sortValue(
  record: UntypedRecord,
  field: SortField,
): string | undefined {
  return textOrUndefined(
    field === "id"
      ? record?.id
      : record?.created_at ??
          record?.meta?.created_at ??
          record?.meta?.timestamps?.created_at,
  )
}

const TIME = /^(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d)(?:\.(\d+))?(Z|[+-]\d\d:\d\d)$/

function timeWithEveryFractionDigit(time: string): string | undefined {
  const [, seconds, fraction = "", zone] = TIME.exec(time) ?? []
  const milliseconds = Date.parse(`${seconds}${zone}`)
  return Number.isNaN(milliseconds)
    ? undefined
    : `${new Date(milliseconds).toISOString()} ${fraction.replace(/0+$/, "")}`
}

function createPosition(field: SortField) {
  let startRank: string | undefined
  let boundaryRank: string | undefined
  let lastRank: string | undefined
  let lastValue: string | undefined
  let lastId: string | undefined
  let idsAtLastRank = new Set<string>()
  let idThatMustComeBack: string | undefined
  let problem: string | undefined

  function isNew(record: UntypedRecord): boolean {
    const id = textOrUndefined(record?.id)
    const value = sortValue(record, field)
    const rank =
      value && field === "created_at"
        ? timeWithEveryFractionDigit(value)
        : value

    if (id === undefined) {
      problem ??= "A record has no id."
      return true
    }
    if (rank === undefined) {
      problem ??= `A record has no ${field} that can be compared.`
      return true
    }
    if (lastRank !== undefined && rank < lastRank) {
      problem ??= `The records are not in ascending order of ${field}. The service can ignore the sort or the filter.`
      return true
    }
    if (rank !== lastRank) {
      problem ??= recordThatDidNotComeBack()
      idsAtLastRank = new Set()
    }

    startRank ??= rank
    lastRank = rank
    lastValue = value
    lastId = id
    if (id === idThatMustComeBack) idThatMustComeBack = undefined
    if (rank === boundaryRank && idsAtLastRank.has(id)) return false
    idsAtLastRank.add(id)
    return true
  }

  function recordThatDidNotComeBack(): string | undefined {
    return idThatMustComeBack === undefined
      ? undefined
      : "The last record before the limit did not come back after it."
  }

  return {
    newRecords: (records: unknown[]) =>
      (records as UntypedRecord[]).filter(isNew),
    problemSoFar: () => problem,
    problemAtEnd: () => problem ?? recordThatDidNotComeBack(),
    problemWithContinuing: () =>
      problem ??
      (lastRank === startRank
        ? `The first and last records before the limit have the same ${field}, so the read cannot move forward.`
        : undefined),
    continueFromLastRecord(): string {
      startRank = boundaryRank = lastRank
      idThatMustComeBack = lastId
      return `ge(${field},${lastValue})`
    },
  }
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

  while (true) {
    const result = await call(list, {
      ...options,
      ...ERRORS_RETURNED_WITH_THEIR_RESPONSE,
      query: {
        ...options.query,
        ...(hasContinued ? { filter: request.filter } : {}),
        "page[limit]": limit,
        "page[offset]": request.offset,
      },
    })
    const page = result.data

    if (result.error !== undefined || !hasRecords(page)) {
      const isFirstPage = previousRecords === undefined
      if (result.response?.status !== 400 || (isFirstPage && !hasContinued)) {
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
      continue
    }

    const records = recordsInAnyOrder(page)
    const isPastTheEnd = page.data.length === 0 || records === previousRecords
    const data = isPastTheEnd
      ? []
      : position?.newRecords(page.data) ?? page.data
    const nextOffset = request.offset + page.data.length
    const isEnd = isPastTheEnd || nextOffset >= exactTotal(page)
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
