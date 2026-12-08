"use client";

import { useCallback, useState } from "react";

import AssignSubjectModal from "./assign-subject-modal";

import type { AvailableSubject } from "../../repositories/class.repository";

type Props = {
  classId: string;
  subjects: AvailableSubject[];
};

export default function AssignSubjectButton({
  classId,
  subjects,
}: Props) {
  const [isOpen, setIsOpen] = useState(false);

  const closeModal = useCallback(() => {
    setIsOpen(false);
  }, []);

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-white hover:opacity-90"
      >
        Assign Subjects
      </button>

      {isOpen && (
        <AssignSubjectModal
          classId={classId}
          subjects={subjects}
          onClose={closeModal}
        />
      )}
    </>
  );
}