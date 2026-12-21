import { PageTableSkeleton } from "@/components/ui/Skeleton";

export default function CampaignsLoading() {
  return <PageTableSkeleton rows={6} columns={8} />;
}
