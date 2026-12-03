import { Skeleton } from "@/components/ui/skeleton";

// Matches the form's geometry: title, terms card, four fields.
export function ApplyLoading() {
  return (
    <div aria-busy="true" className="mx-auto flex w-full max-w-form flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-10 w-3/4" />
        <Skeleton className="h-5 w-full" />
      </div>
      <Skeleton className="h-32 w-full rounded-xl" />
      <Skeleton className="h-28 w-full" />
      <Skeleton className="h-14 w-full" />
      <Skeleton className="min-h-11 w-full" />
      <Skeleton className="min-h-11 w-full" />
    </div>
  );
}
