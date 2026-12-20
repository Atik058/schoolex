"use client";

import { useActionState, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import {
  assignTeacherToSectionSubjectAction,
  type SectionTeacherAssignmentActionState,
} from "../../actions/teacher-assignment.actions";

const initialState: SectionTeacherAssignmentActionState = {
  success: false,
  message: "",
};

type TeacherOption = {
  id: string;
  employeeNo: string;
  firstName: string;
  lastName: string | null;
};

type Props = {
  sectionId: string;
  classSubjectId: string;
  subjectName: string;
  subjectCode: string;
  currentTeacherId: string | null;
  currentTeacherEmployeeNo: string | null;
  teachers: TeacherOption[];
};

export default function SectionTeacherAssignmentButton({
  sectionId,
  classSubjectId,
  subjectName,
  subjectCode,
  currentTeacherId,
  currentTeacherEmployeeNo,
  teachers,
}: Props) {
  const [isOpen, setIsOpen] = useState(false);

  const closeModal = useCallback(() => setIsOpen(false), []);

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="rounded-button border border-border px-3 py-1.5 text-sm font-medium text-foreground hover:bg-muted"
      >
        {currentTeacherEmployeeNo ? "Change Teacher" : "Assign Teacher"}
      </button>

      {isOpen && (
        <SectionTeacherAssignmentModal
          sectionId={sectionId}
          classSubjectId={classSubjectId}
          subjectName={subjectName}
          subjectCode={subjectCode}
          currentTeacherId={currentTeacherId}
          currentTeacherEmployeeNo={currentTeacherEmployeeNo}
          teachers={teachers}
          onClose={closeModal}
        />
      )}
    </>
  );
}

function SectionTeacherAssignmentModal({
  sectionId,
  classSubjectId,
  subjectName,
  subjectCode,
  currentTeacherId,
  currentTeacherEmployeeNo,
  teachers,
  onClose,
}: Props & { onClose: () => void }) {
  const router = useRouter();
  const activeCurrentTeacherId =
    teachers.find((teacher) => teacher.id === currentTeacherId)?.id ?? "";
  const [selectedTeacherId, setSelectedTeacherId] = useState(
    activeCurrentTeacherId,
  );
  const [state, formAction, isPending] = useActionState(
    assignTeacherToSectionSubjectAction,
    initialState,
  );

  useEffect(() => {
    if (state.success) {
      router.refresh();
      onClose();
    }
  }, [state.success, router, onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isPending) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="section-teacher-assignment-title"
        className="w-full max-w-lg rounded-card border border-border bg-surface p-6 shadow-xl"
      >
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <h2
              id="section-teacher-assignment-title"
              className="text-section-heading font-semibold text-foreground"
            >
              {currentTeacherEmployeeNo
                ? "Change Subject Teacher"
                : "Assign Subject Teacher"}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {subjectName} ({subjectCode})
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isPending}
            aria-label="Close modal"
            className="rounded-button px-3 py-2 text-muted-foreground hover:bg-muted disabled:opacity-50"
          >
            ✕
          </button>
        </div>

        {currentTeacherEmployeeNo && (
          <p className="mb-4 text-sm text-muted-foreground">
            Currently assigned: {currentTeacherEmployeeNo}
          </p>
        )}

        <form action={formAction}>
          <input type="hidden" name="sectionId" value={sectionId} />
          <input
            type="hidden"
            name="classSubjectId"
            value={classSubjectId}
          />

          <div className="space-y-2">
            <label
              htmlFor={`teacher-assignment-${classSubjectId}`}
              className="block text-sm font-medium text-foreground"
            >
              Active teacher
            </label>
            <select
              id={`teacher-assignment-${classSubjectId}`}
              name="teacherId"
              value={selectedTeacherId}
              onChange={(event) => setSelectedTeacherId(event.target.value)}
              disabled={teachers.length === 0 || isPending}
              className="w-full rounded-button border border-border bg-surface px-3 py-2.5 text-sm text-foreground outline-none focus:border-primary disabled:cursor-not-allowed disabled:opacity-60"
            >
              <option value="">Select a teacher</option>
              {teachers.map((teacher) => (
                <option key={teacher.id} value={teacher.id}>
                  {teacher.employeeNo} — {teacher.firstName}
                  {teacher.lastName ? ` ${teacher.lastName}` : ""}
                </option>
              ))}
            </select>

            {teachers.length === 0 && (
              <p className="text-sm text-muted-foreground">
                No active teachers are available.
              </p>
            )}
          </div>

          {state.message && (
            <p
              role={state.success ? "status" : "alert"}
              className={`mt-4 text-sm ${
                state.success ? "text-success" : "text-danger"
              }`}
            >
              {state.message}
            </p>
          )}

          <div className="mt-6 flex justify-end gap-3 border-t border-border pt-5">
            <button
              type="button"
              onClick={onClose}
              disabled={isPending}
              className="rounded-button border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-muted disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={
                isPending ||
                !selectedTeacherId ||
                teachers.length === 0
              }
              className="rounded-button bg-primary px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isPending ? "Saving..." : "Save Assignment"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
