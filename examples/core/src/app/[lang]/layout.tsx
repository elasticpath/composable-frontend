import { ReactNode } from "react";
import { requireSupportedLocale } from "src/lib/require-supported-locale";
import "../../styles/globals.css";

export default async function RootLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  requireSupportedLocale(lang);

  return <>{children}</>;
}
