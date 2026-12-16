import { notFound } from "next/navigation"

// Without this route, paths that match nothing never enter the locale segment
// and Next.js serves its built-in 404 without the store layout.
export default function UnmatchedPath(): never {
  notFound()
}
