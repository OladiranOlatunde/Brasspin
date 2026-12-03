import { Card } from "@/components/kit/card";
import { Skeleton } from "@/components/ui/skeleton";

// Skeleton shapes match PageHeader and a Card so nothing shifts when content arrives.
export function AppLoadingView() {
  return (
    <div aria-busy="true">
      <Skeleton className="mb-6 h-10 w-1/3" />
      <Card state={{ status: "loading" }} />
    </div>
  );
}
