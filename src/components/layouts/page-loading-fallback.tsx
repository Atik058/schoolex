import { Suspense } from "react";

type PageLoadingFallbackProps = {
  variant?: "dashboard" | "detail" | "form" | "list";
};

export function PageContentBoundary({
  children,
  variant,
}: PageLoadingFallbackProps & Readonly<{ children: React.ReactNode }>) {
  return (
    <Suspense fallback={<PageLoadingFallback variant={variant} />}>
      {children}
    </Suspense>
  );
}

export function PageLoadingFallback({
  variant = "detail",
}: PageLoadingFallbackProps) {
  return (
    <div
      aria-busy="true"
      aria-label="Loading page content"
      className="mx-auto w-full max-w-5xl space-y-6"
    >
      <div className="space-y-3">
        <div className="h-8 w-56 animate-pulse rounded bg-muted" />
        <div className="h-4 w-80 max-w-full animate-pulse rounded bg-muted" />
      </div>

      {variant === "list" ? (
        <div className="space-y-3 rounded-xl border border-border bg-surface p-6">
          <div className="h-10 w-full animate-pulse rounded bg-muted" />
          {Array.from({ length: 5 }, (_, index) => (
            <div
              key={index}
              className="h-12 w-full animate-pulse rounded bg-muted"
            />
          ))}
        </div>
      ) : variant === "form" ? (
        <div className="space-y-5 rounded-xl border border-border bg-surface p-6">
          {Array.from({ length: 5 }, (_, index) => (
            <div key={index} className="space-y-2">
              <div className="h-4 w-32 animate-pulse rounded bg-muted" />
              <div className="h-10 w-full animate-pulse rounded bg-muted" />
            </div>
          ))}
        </div>
      ) : variant === "dashboard" ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, index) => (
            <div
              key={index}
              className="h-32 animate-pulse rounded-xl border border-border bg-surface"
            />
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="h-36 animate-pulse rounded-xl border border-border bg-surface" />
          <div className="h-56 animate-pulse rounded-xl border border-border bg-surface" />
        </div>
      )}
    </div>
  );
}
