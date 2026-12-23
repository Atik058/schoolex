import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { PageContentBoundary } from "@/src/components/layouts/page-loading-fallback";
import { prisma } from "@/src/lib/prisma";

export default function AuthRedirectPage() {
  return (
    <PageContentBoundary>
      <AuthRedirectContent />
    </PageContentBoundary>
  );
}

async function AuthRedirectContent() {
  const { userId } = await auth();

  if (!userId) {
    redirect("/sign-in");
  }

  const user = await prisma.user.findUnique({
    where: {
      clerkId: userId,
    },
    select: {
      role: true,
      isActive: true,
    },
  });

  // No official Schoolex account.
  // Send the user to the admission entry page.
  if (!user) {
    redirect("/admission/apply");
  }

  if (!user.isActive) {
    redirect("/unauthorized");
  }

  switch (user.role) {
    case "ADMIN":
      redirect("/dashboard/admin");

    case "TEACHER":
      redirect("/dashboard/teacher");

    case "STUDENT":
      redirect("/dashboard/student");

    case "GUARDIAN":
      redirect("/dashboard/guardian");

    default:
      redirect("/unauthorized");
  }

  return null;
}