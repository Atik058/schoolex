import { redirect } from "next/navigation";

import { getCurrentUser } from "@/src/modules/auth/services/auth.service";

export async function DashboardUserGuard({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/sign-in");
  }

  return children;
}
