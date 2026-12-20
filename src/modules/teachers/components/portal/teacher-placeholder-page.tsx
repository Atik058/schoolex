export default function TeacherPlaceholderPage({
  title,
  responsibleModule,
}: {
  title: string;
  responsibleModule: string;
}) {
  return (
    <div className="mx-auto max-w-3xl space-y-4 rounded-xl border border-border bg-surface p-6 shadow-sm">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-primary">
          Placeholder
        </p>
        <h1 className="mt-2 text-page-heading font-semibold text-foreground">
          {title}
        </h1>
      </div>
      <p className="text-sm leading-6 text-muted-foreground">
        This Teacher Portal page is reserved for the {responsibleModule} module.
        It is not implemented yet, so no schedules, records, or events are shown.
      </p>
    </div>
  );
}
