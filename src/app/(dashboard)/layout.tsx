import Navbar from "@/src/components/layouts/navbar";
import Sidebar from "@/src/components/layouts/sidebar";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getCurrentUser } from "@/src/modules/auth/services/auth.service";

async function DashboardSidebar() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/sign-in");
  }

  return <Sidebar role={user.role} />;
}

export default function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="min-h-screen bg-background">
      <Suspense
        fallback={
          <div
            aria-hidden="true"
            className="fixed inset-y-0 left-0 hidden w-[76px] animate-pulse bg-surface md:block lg:w-[260px]"
          />
        }
      >
        <DashboardSidebar />
      </Suspense>

      <div className="min-w-0 md:ml-[76px] lg:ml-[260px]">
        <Suspense
          fallback={
            <div
              aria-hidden="true"
              className="h-16 animate-pulse rounded-xl bg-surface"
            />
          }
        >
          <Navbar />
        </Suspense>
        <main className="min-h-screen min-w-0 m-4">
          {children}
        </main>
      </div>
    </div>
  );
}