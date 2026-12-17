
type Document = {
  id: string;
  originalName: string;
  type: "STUDENT_PHOTO" | "SUPPORTING_DOCUMENT";
  sizeBytes: number;
};

type Props = {
  documents: Document[];
};

export default function SubmittedDocuments({ documents }: Props) {
  return (
    <section className="rounded-xl border border-border bg-surface p-6">
      <h2 className="text-lg font-semibold text-foreground">
        Submitted Documents
      </h2>

      <div className="mt-4 divide-y divide-border">
        {documents.map((document) => (
          <div
            key={document.id}
            className="flex items-center justify-between gap-4 py-3"
          >
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-foreground">
                {document.originalName}
              </p>

              <p className="mt-1 text-xs text-muted-foreground">
                {document.type === "STUDENT_PHOTO"
                  ? "Student Photo"
                  : "Supporting Document"}
              </p>
            </div>

            <span className="shrink-0 text-xs text-muted-foreground">
              {(document.sizeBytes / 1024).toFixed(1)} KB
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
