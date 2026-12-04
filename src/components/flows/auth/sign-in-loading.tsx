import { Skeleton } from "@/components/ui/skeleton";

// Matches the sign-in form: title, one field, one button.
export function SignInLoading() {
  return (
    <div aria-busy="true" className="flex flex-col gap-6">
      <Skeleton className="h-10 w-3/4" />
      <div className="flex flex-col gap-4">
        <Skeleton className="h-5 w-16" />
        <Skeleton className="min-h-11 w-full" />
        <Skeleton className="min-h-11 w-full" />
      </div>
    </div>
  );
}
