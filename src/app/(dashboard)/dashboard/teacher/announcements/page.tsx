import Link from "next/link";

import { requireTeacher } from "@/src/modules/auth/services/authorization.service";
import { getTeacherAnnouncementsService } from "@/src/modules/teachers/services/teacher-announcement.service";
import { PageContentBoundary } from "@/src/components/layouts/page-loading-fallback";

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

export default function TeacherAnnouncementsPage() {
  return (
    <PageContentBoundary variant="list">
      <TeacherAnnouncementsContent />
    </PageContentBoundary>
  );
}

async function TeacherAnnouncementsContent() {
  const user = await requireTeacher();
  const announcements = await getTeacherAnnouncementsService(user.teacher.id);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-page-heading font-semibold text-foreground">
          Announcements
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Published announcements for the school and your assigned sections.
        </p>
      </div>

      {announcements.length > 0 ? (
        <div className="space-y-4">
          {announcements.map((announcement) => (
            <article
              key={announcement.id}
              className="rounded-xl border border-border bg-surface p-5 shadow-sm"
            >
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <h2 className="font-semibold text-foreground">
                  {announcement.title}
                </h2>
                <time
                  dateTime={announcement.publishedAt?.toISOString()}
                  className="shrink-0 text-sm text-muted-foreground"
                >
                  {formatDate(announcement.publishedAt)}
                </time>
              </div>
              <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">
                {announcement.content}
              </p>
              <Link
                href={`/dashboard/teacher/announcements/${announcement.id}`}
                className="mt-4 inline-flex text-sm font-medium text-primary hover:underline"
              >
                Read announcement
              </Link>
            </article>
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-border bg-surface p-6 text-sm text-muted-foreground">
          There are no published announcements available to you.
        </div>
      )}
    </div>
  );
}
