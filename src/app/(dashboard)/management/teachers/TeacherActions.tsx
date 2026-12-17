"use client";

import Link from "next/link";
import { Eye, Pencil, Trash2 } from "lucide-react";

type TeacherActionsProps = {
  teacherId: string;
};

export default function TeacherActions({
  teacherId,
}: TeacherActionsProps) {
  const handleDelete = async () => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this teacher?"
    );

    if (!confirmed) return;

    // Call your delete API or server action here.
  };

  return (
    <div className="flex items-center gap-3">
      <Link
        href={`/management/teachers/${teacherId}`}
        className="text-slate-500 hover:text-blue-600"
        title="View teacher"
        aria-label="View teacher"
      >
        <Eye size={18} />
      </Link>

      <Link
        href={`/management/teachers/${teacherId}/edit`}
        className="text-slate-500 hover:text-amber-600"
        title="Update teacher"
        aria-label="Update teacher"
      >
        <Pencil size={18} />
      </Link>

      <button
        type="button"
        onClick={handleDelete}
        className="text-slate-500 hover:text-red-600"
        title="Delete teacher"
        aria-label="Delete teacher"
      >
        <Trash2 size={18} />
      </button>
    </div>
  );
}