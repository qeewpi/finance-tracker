import { Card, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export function TransactionRowSkeleton() {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5">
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

function FilterStripSkeleton() {
  return (
    <div className="flex w-full items-center gap-1.5">
      <div className="inline-flex shrink-0 items-center gap-0.5 rounded-md border border-border bg-card p-0.5">
        <Skeleton className="h-7 w-10 rounded-sm" />
        <Skeleton className="h-7 w-14 rounded-sm" />
      </div>
      <div className="mx-0.5 h-4 w-px shrink-0 bg-border" />
      <div className="inline-flex flex-1 items-center gap-0.5 rounded-md border border-border bg-card p-0.5">
        <Skeleton className="h-7 flex-1 rounded-sm" />
        <Skeleton className="h-7 flex-1 rounded-sm" />
        <Skeleton className="h-7 flex-1 rounded-sm" />
      </div>
    </div>
  );
}

export function HomeMetricsCardSkeleton() {
  return (
    <Card className="gap-3">
      <CardHeader>
        <Skeleton className="h-5 w-16 rounded-md" />
        <Skeleton className="h-4 w-20 rounded-md" />
      </CardHeader>
      <div className="flex flex-col gap-3">
        <div className="flex items-baseline gap-2.5">
          <Skeleton className="h-7 w-28 rounded-md" />
          <Skeleton className="h-3.5 w-24 rounded-md" />
        </div>
        <div className="flex w-full items-center gap-1">
          <Skeleton className="h-3.5 flex-[3] rounded-[5px]" />
          <Skeleton className="h-3.5 flex-[2] rounded-[5px]" />
          <Skeleton className="h-3.5 flex-1 rounded-[5px]" />
        </div>
        <div className="flex items-center gap-3">
          <Skeleton className="h-3.5 w-16 rounded-md" />
          <Skeleton className="h-3.5 w-14 rounded-md" />
          <Skeleton className="h-3.5 w-12 rounded-md" />
        </div>
      </div>
    </Card>
  );
}

export function MetricsViewSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <Skeleton className="h-8 w-36 rounded-md" />
        <Skeleton className="h-4 w-16 rounded-md" />
      </div>

      <Card className="gap-3.5">
        <div className="mx-auto flex size-[208px] items-center justify-center">
          <Skeleton className="size-[196px] rounded-full" />
        </div>
        <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 pt-1">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Skeleton className="h-6 w-1 rounded-full" />
                <div className="flex flex-col gap-1">
                  <Skeleton className="h-3 w-16 rounded-md" />
                  <Skeleton className="h-3 w-8 rounded-md" />
                </div>
              </div>
              <Skeleton className="h-3.5 w-12 rounded-md" />
            </div>
          ))}
        </div>
      </Card>

      <Card className="gap-3">
        <CardHeader>
          <Skeleton className="h-5 w-28 rounded-md" />
          <Skeleton className="h-4 w-24 rounded-md" />
        </CardHeader>
        <div className="flex items-end gap-1.5 pt-1">
          {[32, 68, 48, 84, 56, 40, 72].map((h, idx) => (
            <div key={idx} className="flex flex-1 flex-col items-center gap-2">
              <div className="flex h-[112px] w-full items-end">
                <Skeleton
                  className="w-full rounded-[6px]"
                  style={{ height: h }}
                />
              </div>
              <Skeleton className="h-3 w-7 rounded-md" />
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

export function HomeDashboardSkeleton() {
  return (
    <>
      <section className="flex flex-col gap-3">
        <div className="flex flex-col items-center gap-2 py-3">
          <Skeleton className="h-4 w-24 rounded-md" />
          <Skeleton className="h-11 w-48 rounded-lg" />
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          {[0, 1, 2].map((idx) => (
            <Card
              key={idx}
              className="items-center gap-1.5 rounded-xl px-2.5 py-3.5 text-center"
            >
              <Skeleton className="mb-1 size-7 rounded-full" />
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

      <Card className="gap-2">
        <CardHeader>
          <Skeleton className="h-5 w-16 rounded-md" />
          <Skeleton className="h-4 w-16 rounded-md" />
        </CardHeader>
        <div className="flex flex-col divide-y divide-border">
          {[0, 1, 2].map((idx) => (
            <div key={idx} className="flex h-14 items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Skeleton className="size-9 rounded-full" />
                <div className="flex flex-col gap-1.5">
                  <Skeleton className="h-4 w-24 rounded-md" />
                  <Skeleton className="h-3 w-16 rounded-md" />
                </div>
              </div>
              <Skeleton className="h-4 w-20 rounded-md" />
            </div>
          ))}
        </div>
      </Card>

      <HomeMetricsCardSkeleton />

      <Card className="gap-3">
        <CardHeader>
          <Skeleton className="h-5 w-36 rounded-md" />
          <Skeleton className="h-4 w-14 rounded-md" />
        </CardHeader>

        <FilterStripSkeleton />

        <div className="flex flex-col gap-0.5">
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

      <FilterStripSkeleton />

      <div className="flex flex-col gap-0.5">
        {[0, 1, 2, 3, 4, 5, 6].map((idx) => (
          <TransactionRowSkeleton key={idx} />
        ))}
      </div>
    </Card>
  );
}

export function SourcesListSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      {[0, 1].map((groupIdx) => (
        <Card key={groupIdx} className="gap-2 pb-2">
          <CardHeader>
            <Skeleton className="h-5 w-20 rounded-md" />
            <Skeleton className="h-4 w-20 rounded-md" />
          </CardHeader>
          <div className="flex flex-col divide-y divide-border">
            {[0, 1].map((idx) => (
              <div key={idx} className="flex h-14 items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <Skeleton className="size-9 rounded-full" />
                  <Skeleton className="h-4 w-24 rounded-md" />
                </div>
                <Skeleton className="h-4 w-20 rounded-md" />
              </div>
            ))}
          </div>
        </Card>
      ))}
    </div>
  );
}
