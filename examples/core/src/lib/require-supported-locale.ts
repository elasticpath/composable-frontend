import { notFound } from "next/navigation"
import { SUPPORTED_LOCALES } from "./i18n"

export function requireSupportedLocale(lang: string): void {
  if (!SUPPORTED_LOCALES.includes(lang)) {
    notFound()
  }
}
