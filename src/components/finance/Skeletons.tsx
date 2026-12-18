import { Card, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export function TransactionRowSkeleton() {
  return (
    <div className="flex items-center justify-between gap-3 py-3">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <Skeleton className="size-9 shrink-0 rounded-full" />
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <Skeleton className="h-4 w-36 max-w-full rounded-md" />
          <Skeleton className="h-3 w-24 max-w-full rounded-md" />
        </div>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1.5">
        <Skeleton className="h-4 w-16 rounded-md" />
        <Skeleton className="h-3 w-12 rounded-md" />
      </div>
    </div>
  );
}

export function HomeDashboardSkeleton() {
  return (
    <>
      <section className="flex flex-col gap-3">
        <div className="flex flex-col items-center gap-2 py-2">
          <Skeleton className="h-4 w-24 rounded-md" />
          <Skeleton className="h-11 w-48 rounded-lg" />
        </div>

        <div className="grid grid-cols-3 gap-2">
          {[0, 1, 2].map((idx) => (
            <Card
              key={idx}
              className="items-center gap-1.5 rounded-xl px-2.5 py-3 text-center"
            >
              <Skeleton className="mb-0.5 size-7 rounded-full" />
              <Skeleton className="h-4 w-12 rounded-md" />
              <Skeleton className="h-3 w-14 rounded-md" />
            </Card>
          ))}
        </div>

        <Card className="flex-row items-center justify-between rounded-xl px-4 py-3.5">
          <div className="flex flex-col gap-1.5">
            <Skeleton className="h-3 w-28 rounded-md" />
            <Skeleton className="h-5 w-24 rounded-md" />
          </div>
          <Skeleton className="h-6 w-20 rounded-full" />
        </Card>
      </section>

      <Card className="gap-3">
        <CardHeader>
          <Skeleton className="h-5 w-16 rounded-md" />
          <Skeleton className="h-4 w-16 rounded-md" />
        </CardHeader>
        <div className="flex gap-2.5 overflow-hidden">
          <div className="flex min-w-[80%] flex-col justify-between gap-3 rounded-lg border border-border bg-secondary p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Skeleton className="size-7 rounded-full" />
                <Skeleton className="h-4 w-20 rounded-md" />
              </div>
              <Skeleton className="h-5 w-16 rounded-md" />
            </div>
            <Skeleton className="h-7 w-28 rounded-lg" />
          </div>
        </div>
      </Card>

      <Card className="gap-3">
        <CardHeader>
          <Skeleton className="h-5 w-36 rounded-md" />
          <Skeleton className="h-4 w-14 rounded-md" />
        </CardHeader>

        <div className="flex items-center gap-1.5">
          <Skeleton className="h-7 w-12 rounded-md" />
          <Skeleton className="h-7 w-16 rounded-md" />
          <Skeleton className="h-7 w-20 rounded-md" />
          <Skeleton className="h-7 w-16 rounded-md" />
        </div>

        <div className="divide-y divide-border/50">
          {[0, 1, 2, 3, 4].map((idx) => (
            <TransactionRowSkeleton key={idx} />
          ))}
        </div>
      </Card>
    </>
  );
}

export function TransactionsListSkeleton() {
  return (
    <Card className="gap-3">
      <CardHeader>
        <Skeleton className="h-5 w-28 rounded-md" />
        <Skeleton className="h-4 w-14 rounded-md" />
      </CardHeader>

      <div className="flex items-center gap-1.5">
        <Skeleton className="h-7 w-12 rounded-md" />
        <Skeleton className="h-7 w-16 rounded-md" />
        <Skeleton className="h-7 w-20 rounded-md" />
        <Skeleton className="h-7 w-16 rounded-md" />
      </div>

      <div className="divide-y divide-border/50">
        {[0, 1, 2, 3, 4, 5, 6].map((idx) => (
          <TransactionRowSkeleton key={idx} />
        ))}
      </div>
    </Card>
  );
}

export function SourcesListSkeleton() {
  return (
    <Card className="gap-3 px-5 py-4">
      <div className="flex flex-col gap-2.5">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="flex w-full flex-col justify-between gap-3 rounded-lg border border-border bg-secondary p-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Skeleton className="size-7 rounded-full" />
                <Skeleton className="h-4 w-24 rounded-md" />
              </div>
              <Skeleton className="h-5 w-16 rounded-md" />
            </div>
            <Skeleton className="h-7 w-32 rounded-lg" />
          </div>
        ))}
      </div>
    </Card>
  );
}
