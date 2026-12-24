import { Skeleton } from "@/components/ui/skeleton";

export function QuoteCardSkeleton() {
  return (
    <div
      className="glass-panel w-full p-3.5 sm:p-9 lg:p-11"
      aria-hidden="true"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex gap-2">
          <Skeleton className="h-5 w-20 rounded-full" />
          <Skeleton className="h-5 w-16 rounded-full" />
        </div>
        <div className="-my-2.5 -mr-2 flex shrink-0 gap-1 sm:-mr-2.5 sm:gap-1.5">
          <Skeleton className="h-10 w-8 rounded-md sm:w-9" />
          <Skeleton className="h-10 w-8 rounded-md sm:w-9" />
          <Skeleton className="h-10 w-8 rounded-md sm:w-9" />
        </div>
      </div>

      <div className="my-8 flex min-h-60 flex-col justify-center gap-4 sm:my-9">
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-8 w-[92%]" />
        <Skeleton className="h-8 w-3/5" />
        <Skeleton className="mt-3 h-4 w-32" />
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex gap-2">
          <Skeleton className="h-10 flex-1 sm:w-40 sm:flex-none" />
          <Skeleton className="h-10 w-12 sm:w-32" />
        </div>
        <Skeleton className="h-11 w-full sm:ml-auto sm:w-36" />
      </div>
    </div>
  );
}
