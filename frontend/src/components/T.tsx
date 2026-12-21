"use client";

import { useLanguage } from "@/i18n/LanguageProvider";

export function T({ bn, en }: { bn: string; en: string }) {
  const { locale } = useLanguage();
  return <>{locale === "en" ? en : bn}</>;
}
