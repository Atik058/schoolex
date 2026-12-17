
import Link from "next/link";
import { SignOutButton } from "@clerk/nextjs";

export default function AdmissionLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="min-h-screen bg-background">
      {/* Applicant Portal Header */}
      <header className="sticky top-0 z-40 border-b border-border bg-surface">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          {/* Branding */}
          <Link
            href="/admission/guidelines"
            className="flex items-center gap-2"
          >
            <span className="text-xl font-bold text-primary">
              Schoolex
            </span>

            <span className="hidden border-l border-border pl-2 text-sm text-muted-foreground sm:inline">
              Admission Portal
            </span>
          </Link>

          {/* Navigation */}
          <nav className="flex items-center gap-3 sm:gap-6">
            <Link
              href="/admission/status"
              className="text-sm font-medium text-muted-foreground transition-colors hover:text-primary"
            >
              Application Status
            </Link>

            <SignOutButton redirectUrl="/sign-in">
              <button
                type="button"
                className="rounded-lg border border-border px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted"
              >
                Sign Out
              </button>
            </SignOutButton>
          </nav>
        </div>
      </header>

      {/* Applicant Portal Content */}
      <main className="mx-auto min-h-[calc(100vh-4rem)] w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {children}
      </main>

      {/* Footer */}
      <footer className="border-t border-border bg-surface">
        <div className="mx-auto max-w-7xl px-4 py-5 text-center text-xs text-muted-foreground sm:px-6 lg:px-8">
          © {new Date().getFullYear()} Schoolex. All rights reserved.
        </div>
      </footer>
    </div>
  );
}
