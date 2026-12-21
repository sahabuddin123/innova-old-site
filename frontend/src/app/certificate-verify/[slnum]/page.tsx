import type { Metadata } from "next";
import CertificateVerifyView, { type CertificateVerifyPayload } from "@/components/CertificateVerifyView";
import { apiFetch } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slnum: string }>;
}): Promise<Metadata> {
  const { slnum } = await params;
  return { title: `Certificate Verify (${slnum})` };
}

export default async function CertificateVerifySerialPage({
  params,
}: {
  params: Promise<{ slnum: string }>;
}) {
  const { slnum } = await params;
  let data: CertificateVerifyPayload | null = null;
  let errorMessage = "";

  try {
    const res = await apiFetch<CertificateVerifyPayload>(
      `/certificate-verify/${encodeURIComponent(slnum)}`
    );
    data = res.data;
  } catch (err) {
    errorMessage = err instanceof Error ? err.message : "দুঃখিত! সার্টিফিকেট খুঁজে পাওয়া যায়নি।";
  }

  return (
    <CertificateVerifyView
      data={data}
      errorMessage={errorMessage || undefined}
      retryHref="/certificate-verify"
    />
  );
}
