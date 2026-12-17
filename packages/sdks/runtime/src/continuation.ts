type SortField = "id" | "created_at"

type UntypedRecord =
  | {
      id?: unknown
      created_at?: unknown
      meta?: { created_at?: unknown; timestamps?: { created_at?: unknown } }
    }
  | undefined

export function sortFieldToContinueBy(sort: unknown): SortField | undefined {
  return sort === "id" || sort === "created_at" ? sort : undefined
}

export function textOrUndefined(value: unknown): string | undefined {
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

const ISO_TIMESTAMP =
  /^(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d)(?:\.(\d+))?(Z|[+-]\d\d:\d\d)$/

function timeWithEveryFractionDigit(time: string): string | undefined {
  const [, seconds, fraction = "", zone] = ISO_TIMESTAMP.exec(time) ?? []
  const milliseconds = Date.parse(`${seconds}${zone}`)
  return Number.isNaN(milliseconds)
    ? undefined
    : `${new Date(milliseconds).toISOString()} ${fraction.replace(/0+$/, "")}`
}

export function createPosition(field: SortField) {
  let startRank: string | undefined
  let boundaryRank: string | undefined
  let lastRank: string | undefined
  let lastValue: string | undefined
  let lastId: string | undefined
  let idsAtLastRank = new Set<string>()
  let idThatMustComeBack: string | undefined
  let problem: string | undefined

  function advanceAndCheckIsNew(record: UntypedRecord): boolean {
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
    advanceAndKeepNew: (records: unknown[]) =>
      (records as UntypedRecord[]).filter(advanceAndCheckIsNew),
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
