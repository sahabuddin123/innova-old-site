import { FormSkeleton } from "@/components/ui/Skeleton";

export default function ChangePasswordLoading() {
  return <FormSkeleton groups={1} fieldsPerGroup={3} />;
}
