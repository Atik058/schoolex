import Navbar from "@/src/components/layouts/navbar";
import Sidebar from "@/src/components/layouts/sidebar";

export const instant = false;
export default function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
     <div className="min-h-screen bg-background">
      <Sidebar />

      <div className="min-w-0 md:ml-[76px] lg:ml-[260px]">
        <Navbar />
        <main className="min-h-screen min-w-0 m-4">
          {children}
        </main>
      </div>
    </div>
  );
}