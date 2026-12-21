"use client";

import { usePathname } from "next/navigation";
import { RouteMatchingSkeleton } from "@/components/ui/Skeleton";

export default function AdminLoading() {
  const pathname = usePathname();
  return <RouteMatchingSkeleton pathname={pathname} />;
}
