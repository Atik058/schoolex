"use client";

import Link from "next/link";
import { Eye, Pencil } from "lucide-react";
import TeacherStatusControl from "@/src/modules/teachers/components/admin/teacher-status-control";

type TeacherActionsProps = {
  teacherId: string;
  isActive: boolean;
};

export default function TeacherActions({
  teacherId,
  isActive,
}: TeacherActionsProps) {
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
      <TeacherStatusControl teacherId={teacherId} isActive={isActive} />
    </div>
  );
}