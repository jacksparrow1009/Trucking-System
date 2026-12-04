import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { cn } from "@/lib/utils";

function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-md bg-slate-200/80", className)} />;
}

function TopProgressBar() {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-x-0 top-0 z-50 h-1 overflow-hidden bg-emerald-100 md:left-64"
    >
      <div className="nav-progress-bar h-full w-1/3 rounded-full bg-emerald-600" />
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-label="Loading dashboard">
      <TopProgressBar />
      {/* Header + Action Buttons */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <div className="flex items-center gap-2.5">
            <Skeleton className="h-7 w-40" />
            <Skeleton className="h-5 w-36 rounded-full bg-emerald-100" />
          </div>
          <Skeleton className="h-4 w-56" />
        </div>
        <div className="flex flex-wrap gap-2">
          <Skeleton className="h-11 w-32 rounded-xl bg-emerald-200/70" />
          <Skeleton className="h-11 w-36 rounded-xl" />
          <Skeleton className="h-11 w-32 rounded-xl" />
        </div>
      </div>

      {/* Search Bar */}
      <Card>
        <CardContent className="p-3">
          <div className="flex flex-col gap-2 sm:flex-row">
            <Skeleton className="h-10 flex-1 rounded-lg" />
            <Skeleton className="h-10 w-36 rounded-lg bg-emerald-200/70" />
          </div>
        </CardContent>
      </Card>

      {/* 3 KPI Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Card key={i} className="relative overflow-hidden">
            <div className="absolute inset-x-0 top-0 h-1 bg-slate-200" />
            <CardHeader className="pb-3 pt-5">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-2">
                  <Skeleton className="h-3.5 w-32" />
                  <Skeleton className="h-7 w-28" />
                </div>
                <Skeleton className="h-10 w-10 rounded-xl" />
              </div>
            </CardHeader>
            <CardContent className="border-t border-slate-100 bg-slate-50/50 py-3">
              <div className="flex items-center justify-between">
                <Skeleton className="h-3.5 w-36" />
                <Skeleton className="h-3.5 w-20" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Recent Bilties + Parties Owing */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="overflow-hidden lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-4">
            <div className="space-y-1.5">
              <Skeleton className="h-5 w-36" />
              <Skeleton className="h-3.5 w-52" />
            </div>
            <Skeleton className="h-8 w-24 rounded-lg" />
          </CardHeader>
          <CardContent className="p-0">
            <div className="border-b border-slate-200 bg-slate-100/90 px-4 py-3">
              <Skeleton className="h-3.5 w-full" />
            </div>
            <div className="divide-y divide-slate-100">
              {[0, 1, 2, 3, 4].map((row) => (
                <div key={row} className="flex items-center justify-between gap-4 px-4 py-4">
                  <div className="space-y-1.5">
                    <Skeleton className="h-4 w-24" />
                    <Skeleton className="h-3 w-20" />
                  </div>
                  <div className="hidden flex-1 space-y-1.5 sm:block">
                    <Skeleton className="h-4 w-44" />
                    <Skeleton className="h-5 w-36 rounded-md bg-emerald-100/70" />
                  </div>
                  <Skeleton className="h-6 w-20 rounded-md" />
                  <div className="space-y-1.5 text-right">
                    <Skeleton className="ml-auto h-4 w-20" />
                    <Skeleton className="ml-auto h-5 w-16 rounded-full" />
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="overflow-hidden">
          <CardHeader className="border-b border-slate-100 pb-4">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-3.5 w-48" />
          </CardHeader>
          <CardContent className="space-y-2.5 p-4">
            {[0, 1, 2, 3].map((item) => (
              <div
                key={item}
                className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/70 p-3"
              >
                <div className="space-y-1.5">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-3 w-20" />
                </div>
                <div className="space-y-1.5 text-right">
                  <Skeleton className="ml-auto h-4 w-20" />
                  <Skeleton className="ml-auto h-3 w-12" />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export function TablePageSkeleton({
  withFilters = false,
  withPills = false,
  rows = 6,
}: {
  withFilters?: boolean;
  withPills?: boolean;
  rows?: number;
}) {
  return (
    <div className="space-y-5" role="status" aria-label="Loading page">
      <TopProgressBar />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-4 w-72 max-w-full" />
        </div>
        <Skeleton className="h-10 w-36 rounded-lg bg-emerald-200/70" />
      </div>

      {withFilters && (
        <Card>
          <CardContent className="p-4">
            <div className="flex flex-col gap-2 sm:flex-row">
              <Skeleton className="h-10 flex-1 rounded-lg" />
              <Skeleton className="h-10 w-40 rounded-lg" />
              <Skeleton className="h-10 w-24 rounded-lg bg-emerald-200/70" />
            </div>
          </CardContent>
        </Card>
      )}

      {withPills && (
        <div className="flex flex-wrap gap-2">
          {[0, 1, 2, 3, 4].map((p) => (
            <Skeleton key={p} className="h-8 w-28 rounded-lg" />
          ))}
        </div>
      )}

      <Card className="overflow-hidden">
        <CardContent className="p-0">
          <div className="border-b border-slate-200 bg-slate-100/90 px-4 py-3">
            <div className="grid grid-cols-5 gap-4">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-3.5 w-32" />
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-3.5 w-20 justify-self-end" />
              <Skeleton className="h-3.5 w-16 justify-self-end" />
            </div>
          </div>
          <div className="divide-y divide-slate-100">
            {Array.from({ length: rows }).map((_, i) => (
              <div key={i} className="grid grid-cols-5 items-center gap-4 px-4 py-4">
                <div className="space-y-1.5">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-3 w-20" />
                </div>
                <div className="space-y-1.5">
                  <Skeleton className="h-4 w-36" />
                  <Skeleton className="h-3 w-28" />
                </div>
                <Skeleton className="h-6 w-24 rounded-md" />
                <Skeleton className="h-4 w-20 justify-self-end" />
                <div className="flex justify-end gap-1.5">
                  <Skeleton className="h-6 w-20 rounded-full" />
                  <Skeleton className="h-8 w-16 rounded-lg" />
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export function SummaryTableSkeleton({ cards = 3 }: { cards?: 3 | 4 }) {
  return (
    <div className="space-y-6" role="status" aria-label="Loading ledger">
      <TopProgressBar />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-7 w-52" />
          <Skeleton className="h-4 w-72 max-w-full" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-10 w-36 rounded-lg" />
          <Skeleton className="h-10 w-36 rounded-lg bg-emerald-200/70" />
        </div>
      </div>

      <div
        className={cn(
          "grid gap-4",
          cards === 4 ? "sm:grid-cols-2 lg:grid-cols-4" : "md:grid-cols-3"
        )}
      >
        {Array.from({ length: cards }).map((_, i) => (
          <Card key={i} className="relative overflow-hidden">
            <div className="absolute inset-x-0 top-0 h-1 bg-slate-200" />
            <CardHeader className="space-y-2 pb-4 pt-5">
              <Skeleton className="h-3.5 w-32" />
              <Skeleton className="h-7 w-28" />
            </CardHeader>
          </Card>
        ))}
      </div>

      <Card className="overflow-hidden">
        <CardHeader className="border-b border-slate-100 pb-4">
          <Skeleton className="h-5 w-44" />
          <Skeleton className="h-3.5 w-64" />
        </CardHeader>
        <CardContent className="p-0">
          <div className="border-b border-slate-200 bg-slate-100/90 px-4 py-3">
            <Skeleton className="h-3.5 w-full" />
          </div>
          <div className="divide-y divide-slate-100">
            {[0, 1, 2, 3, 4].map((row) => (
              <div key={row} className="flex items-center justify-between gap-4 px-4 py-4">
                <div className="space-y-1.5">
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="h-3 w-24" />
                </div>
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-8 w-28 rounded-lg" />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export function FormPageSkeleton() {
  return (
    <div className="space-y-5" role="status" aria-label="Loading form">
      <TopProgressBar />
      <div className="space-y-2">
        <Skeleton className="h-7 w-56" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>

      {[0, 1].map((card) => (
        <Card key={card}>
          <CardHeader className="space-y-1.5">
            <Skeleton className="h-5 w-44" />
            <Skeleton className="h-3.5 w-72 max-w-full" />
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2, 3, 4, 5].map((field) => (
              <div key={field} className="space-y-2">
                <Skeleton className="h-3.5 w-28" />
                <Skeleton className="h-10 w-full rounded-lg" />
              </div>
            ))}
          </CardContent>
        </Card>
      ))}

      <div className="flex justify-end gap-2">
        <Skeleton className="h-10 w-24 rounded-lg" />
        <Skeleton className="h-10 w-44 rounded-lg bg-emerald-200/70" />
      </div>
    </div>
  );
}

export function DetailPageSkeleton() {
  return (
    <div className="space-y-5" role="status" aria-label="Loading details">
      <TopProgressBar />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Skeleton className="h-7 w-40" />
            <Skeleton className="h-6 w-24 rounded-full" />
            <Skeleton className="h-6 w-20 rounded-full" />
          </div>
          <Skeleton className="h-4 w-64" />
        </div>
        <div className="flex flex-wrap gap-2">
          <Skeleton className="h-10 w-28 rounded-lg" />
          <Skeleton className="h-10 w-32 rounded-lg bg-emerald-200/70" />
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Card key={i}>
            <CardHeader className="space-y-2 pb-4">
              <Skeleton className="h-3.5 w-28" />
              <Skeleton className="h-6 w-32" />
            </CardHeader>
          </Card>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="space-y-1.5">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-3.5 w-56" />
          </CardHeader>
          <CardContent className="space-y-3">
            {[0, 1, 2, 3].map((row) => (
              <Skeleton key={row} className="h-12 w-full rounded-lg" />
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="space-y-1.5">
            <Skeleton className="h-5 w-36" />
            <Skeleton className="h-3.5 w-44" />
          </CardHeader>
          <CardContent className="space-y-3">
            <Skeleton className="h-10 w-full rounded-lg" />
            <Skeleton className="h-10 w-full rounded-lg" />
            <Skeleton className="h-10 w-full rounded-lg bg-emerald-200/70" />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export function PrintPageSkeleton() {
  return (
    <div className="space-y-4" role="status" aria-label="Loading printable document">
      <TopProgressBar />
      <div className="flex items-center justify-between gap-2">
        <Skeleton className="h-9 w-28 rounded-lg" />
        <div className="flex gap-2">
          <Skeleton className="h-9 w-36 rounded-lg" />
          <Skeleton className="h-9 w-28 rounded-lg bg-emerald-200/70" />
        </div>
      </div>
      <Card className="mx-auto max-w-3xl p-6 sm:p-8">
        <div className="space-y-5">
          <div className="flex justify-between border-b border-slate-200 pb-4">
            <div className="space-y-2">
              <Skeleton className="h-6 w-56" />
              <Skeleton className="h-4 w-44" />
            </div>
            <div className="space-y-2 text-right">
              <Skeleton className="ml-auto h-6 w-28" />
              <Skeleton className="ml-auto h-4 w-24" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Skeleton className="h-24 w-full rounded-lg" />
            <Skeleton className="h-24 w-full rounded-lg" />
          </div>
          <Skeleton className="h-40 w-full rounded-lg" />
          <div className="flex justify-between pt-4">
            <Skeleton className="h-12 w-36" />
            <Skeleton className="h-12 w-36" />
          </div>
        </div>
      </Card>
    </div>
  );
}
