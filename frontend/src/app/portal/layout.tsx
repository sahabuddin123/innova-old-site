import type { Metadata } from "next";
import PortalShell from "@/components/PortalShell";
import { NOINDEX_METADATA } from "@/lib/seo";

export const metadata: Metadata = {
  ...NOINDEX_METADATA,
  title: {
    default: "Student Portal",
    template: "%s | Student Portal",
  },
};

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return <PortalShell>{children}</PortalShell>;
}
