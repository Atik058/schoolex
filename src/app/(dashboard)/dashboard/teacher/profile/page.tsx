import { requireTeacher } from "@/src/modules/auth/services/authorization.service";
import { getTeacherPortalProfileService } from "@/src/modules/teachers/services/teacher.service";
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

function ProfileField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="mt-1 whitespace-pre-wrap font-medium text-foreground">
        {value || "—"}
      </dd>
    </div>
  );
}

export default function TeacherProfilePage() {
  return (
    <PageContentBoundary variant="detail">
      <TeacherProfileContent />
    </PageContentBoundary>
  );
}

async function TeacherProfileContent() {
  const user = await requireTeacher();
  const profile = await getTeacherPortalProfileService(user.teacher.id);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-page-heading font-semibold text-foreground">
          My Profile
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Your profile information is read-only. Contact an administrator to
          request a change.
        </p>
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <section className="rounded-xl border border-border bg-surface p-6 shadow-sm">
          <h2 className="font-semibold text-foreground">Personal information</h2>
          <dl className="mt-5 grid gap-5">
            <ProfileField
              label="Full name"
              value={[profile.firstName, profile.lastName]
                .filter(Boolean)
                .join(" ")}
            />
            <ProfileField label="Employee number" value={profile.employeeNo} />
            <ProfileField label="Email" value={profile.email ?? "—"} />
            <ProfileField label="Phone number" value={profile.phone ?? "—"} />
            <ProfileField label="Address" value={profile.address ?? "—"} />
          </dl>
        </section>

        <div className="space-y-6">
          <section className="rounded-xl border border-border bg-surface p-6 shadow-sm">
            <h2 className="font-semibold text-foreground">
              Professional information
            </h2>
            <dl className="mt-5 grid gap-5">
              <ProfileField
                label="Joining date"
                value={formatDate(profile.joiningDate)}
              />
            </dl>
          </section>

          <section className="rounded-xl border border-border bg-surface p-6 shadow-sm">
            <h2 className="font-semibold text-foreground">
              Account information
            </h2>
            <dl className="mt-5 grid gap-5">
              <ProfileField
                label="Login email"
                value={profile.user?.email ?? "—"}
              />
              <ProfileField
                label="Account status"
                value={
                  profile.user
                    ? profile.user.isActive
                      ? "Active"
                      : "Inactive"
                    : "Unavailable"
                }
              />
              <ProfileField
                label="Account role"
                value={profile.user?.role ?? "Unavailable"}
              />
            </dl>
          </section>
        </div>
      </div>
    </div>
  );
}
