import Navbar from "@/src/components/layouts/navbar";
import Sidebar from "@/src/components/layouts/sidebar";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/src/modules/auth/services/auth.service";

export const instant = false;
export default async function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/sign-in");
  }

  return (
     <div className="min-h-screen bg-background">
      <Sidebar role={user.role} />

      <div className="min-w-0 md:ml-[76px] lg:ml-[260px]">
        <Navbar />
        <main className="min-h-screen min-w-0 m-4">
          {children}
        </main>
      </div>
    </div>
  );
}