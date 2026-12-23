import Link from "next/link";
import { notFound } from "next/navigation";

import { requireTeacher } from "@/src/modules/auth/services/authorization.service";
import { getTeacherAnnouncementDetailsService } from "@/src/modules/teachers/services/teacher-announcement.service";
import { PageContentBoundary } from "@/src/components/layouts/page-loading-fallback";

type PageProps = {
  params: Promise<{ announcementId: string }>;
};

function formatDate(value: Date | null) {
  return value
    ? value.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      })
    : "—";
}

export default function TeacherAnnouncementDetailsPage(props: PageProps) {
  return (
    <PageContentBoundary variant="detail">
      <TeacherAnnouncementDetailsContent {...props} />
    </PageContentBoundary>
  );
}

async function TeacherAnnouncementDetailsContent({
  params,
}: PageProps) {
  const user = await requireTeacher();
  const { announcementId } = await params;
  const announcement = await getTeacherAnnouncementDetailsService(
    user.teacher.id,
    announcementId,
  );

  if (!announcement) {
    notFound();
  }

  return (
    <article className="mx-auto max-w-3xl space-y-5 rounded-xl border border-border bg-surface p-6 shadow-sm">
      <Link
        href="/dashboard/teacher/announcements"
        className="text-sm text-muted-foreground hover:text-primary"
      >
        ← Back to announcements
      </Link>
      <header className="border-b border-border pb-4">
        <h1 className="text-page-heading font-semibold text-foreground">
          {announcement.title}
        </h1>
        <time
          dateTime={announcement.publishedAt?.toISOString()}
          className="mt-2 block text-sm text-muted-foreground"
        >
          Published {formatDate(announcement.publishedAt)}
        </time>
      </header>
      <div className="whitespace-pre-wrap text-sm leading-7 text-foreground">
        {announcement.content}
      </div>
    </article>
  );
}
