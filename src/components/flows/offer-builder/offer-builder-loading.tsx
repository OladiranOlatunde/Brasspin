import { Skeleton } from "@/components/ui/skeleton";

// Shaped like the section stack so nothing shifts when the form arrives (FES-001 ER-16, section 11.3).
export function OfferBuilderLoading() {
  return (
    <div aria-busy="true" className="flex max-w-form flex-col gap-4">
      <Skeleton className="h-10 w-2/3" />
      <Skeleton className="h-4 w-full" />
      {Array.from({ length: 4 }, (_, index) => (
        <Skeleton key={index} className="h-14 w-full rounded-xl" />
      ))}
    </div>
  );
}
