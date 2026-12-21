import type { Metadata } from "next";
import CertificateVerifyClient from "@/components/CertificateVerifyClient";
import { resolvePageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  return resolvePageMetadata("/certificate-verify", {
  title: "Certificate Verification",
  description:
    "Verify official INNOVA Computers BD, BTEB, and NSDA student certificates online using certificate serial or registration number."
});
}

export default function CertificateVerifyPage() {
  return <CertificateVerifyClient />;
}
