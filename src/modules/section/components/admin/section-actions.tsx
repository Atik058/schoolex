
"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import SectionEditModal from "./section-edit-modal";
import { Eye, Pencil, Trash2 } from "lucide-react";

type SectionActionsProps = {
  section: {
    id: string;
    name: string;
    capacity: number | null;
    className: string;
  };
};

export default function SectionActions({ section }: SectionActionsProps) {
  const [isEditOpen, setIsEditOpen] = useState(false);
  const router = useRouter();

  const handleSuccess = useCallback(() => {
    setIsEditOpen(false);
    router.refresh();
  }, [router]);

return (
  <>
    <div className="flex items-center justify-end gap-2">
      {/* View */}
      <Link
        href={`/management/section/${section.id}`}
        title="View section"
        aria-label="View section"
        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:border-primary/30 hover:bg-primary/10 hover:text-primary"
      >
        <Eye className="h-4 w-4" />
      </Link>

      {/* Edit */}
      <button
        type="button"
        onClick={() => setIsEditOpen(true)}
        title="Edit section"
        aria-label="Edit section"
        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border text-primary transition-colors hover:border-primary/30 hover:bg-primary/10"
      >
        <Pencil className="h-4 w-4" />
      </button>

      {/* Delete */}
      <button
        type="button"
        disabled
        title="Section deletion is not available yet"
        aria-label="Delete section"
        className="inline-flex h-9 w-9 cursor-not-allowed items-center justify-center rounded-lg border border-border text-muted-foreground opacity-40"
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </div>

    {isEditOpen && (
      <SectionEditModal
        section={section}
        onClose={() => setIsEditOpen(false)}
        onSuccess={handleSuccess}
      />
    )}
  </>
);
}
