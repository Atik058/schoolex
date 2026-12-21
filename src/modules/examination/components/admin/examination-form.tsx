"use client";

import Link from "next/link";
import { useActionState, useState } from "react";

import {
  createExaminationAction,
  updateDraftExaminationAction,
  type ExaminationActionState,
} from "../../actions/examination.actions";

type ClassSubjectOption = {
  academicYearId: string;
  classId: string;
  className: string;
  classSortOrder: number;
  subjectId: string;
  subjectName: string;
  subjectCode: string;
};

type ConfiguredClass = {
  classId: string;
  className: string;
  subjects: {
    id: string;
    name: string;
    code: string;
  }[];
};

type InitialExamination = {
  id: string;
  academicYearId: string;
  name: string;
  startDate: string;
  endDate: string;
  classes: ConfiguredClass[];
};

type ExaminationFormProps = {
  mode: "create" | "edit";
  academicYears: { id: string; name: string }[];
  activeAcademicYearId: string | null;
  classSubjects: ClassSubjectOption[];
  initialData?: InitialExamination;
};

type SubjectChoice = {
  id: string;
  name: string;
  code: string;
  isOffered: boolean;
};

type ClassChoice = {
  id: string;
  name: string;
  sortOrder: number;
  subjects: SubjectChoice[];
};

const initialState: ExaminationActionState = {
  success: false,
  message: "",
};

function getInitialSelections(classes: ConfiguredClass[] | undefined) {
  return Object.fromEntries(
    (classes ?? []).map((item) => [
      item.classId,
      item.subjects.map((subject) => subject.id),
    ]),
  );
}

export default function ExaminationForm({
  mode,
  academicYears,
  activeAcademicYearId,
  classSubjects,
  initialData,
}: ExaminationFormProps) {
  const action =
    mode === "create"
      ? createExaminationAction
      : updateDraftExaminationAction;
  const [state, formAction, isPending] = useActionState(action, initialState);
  const [academicYearId, setAcademicYearId] = useState(
    initialData?.academicYearId ?? activeAcademicYearId ?? "",
  );
  const [selectedSubjects, setSelectedSubjects] = useState<
    Record<string, string[]>
  >(() => getInitialSelections(initialData?.classes));

  const classChoices = new Map<string, ClassChoice>();

  for (const offering of classSubjects) {
    if (offering.academicYearId !== academicYearId) continue;

    let classChoice = classChoices.get(offering.classId);

    if (!classChoice) {
      classChoice = {
        id: offering.classId,
        name: offering.className,
        sortOrder: offering.classSortOrder,
        subjects: [],
      };
      classChoices.set(offering.classId, classChoice);
    }

    classChoice.subjects.push({
      id: offering.subjectId,
      name: offering.subjectName,
      code: offering.subjectCode,
      isOffered: true,
    });
  }

  if (
    initialData &&
    academicYearId === initialData.academicYearId
  ) {
    for (const configuredClass of initialData.classes) {
      let classChoice = classChoices.get(configuredClass.classId);

      if (!classChoice) {
        classChoice = {
          id: configuredClass.classId,
          name: configuredClass.className,
          sortOrder: Number.MAX_SAFE_INTEGER,
          subjects: [],
        };
        classChoices.set(configuredClass.classId, classChoice);
      }

      for (const subject of configuredClass.subjects) {
        if (!classChoice.subjects.some((choice) => choice.id === subject.id)) {
          classChoice.subjects.push({ ...subject, isOffered: false });
        }
      }
    }
  }

  const sortedClassChoices = [...classChoices.values()].sort(
    (left, right) =>
      left.sortOrder - right.sortOrder || left.name.localeCompare(right.name),
  );
  const selectedClasses = Object.entries(selectedSubjects)
    .filter(([, subjectIds]) => subjectIds.length > 0)
    .map(([classId, subjectIds]) => ({ classId, subjectIds }));
  const selectedUnavailableSubject = sortedClassChoices.some((classChoice) =>
    classChoice.subjects.some(
      (subject) =>
        !subject.isOffered &&
        selectedSubjects[classChoice.id]?.includes(subject.id),
    ),
  );

  function toggleSubject(classId: string, subjectId: string) {
    setSelectedSubjects((current) => {
      const currentIds = current[classId] ?? [];
      const nextIds = currentIds.includes(subjectId)
        ? currentIds.filter((id) => id !== subjectId)
        : [...currentIds, subjectId];

      return { ...current, [classId]: nextIds };
    });
  }

  return (
    <form
      action={formAction}
      className="space-y-6 rounded-xl border border-border bg-surface p-6 shadow-sm"
    >
      {initialData && (
        <input
          type="hidden"
          name="examinationId"
          value={initialData.id}
        />
      )}
      <input
        type="hidden"
        name="classes"
        value={JSON.stringify(selectedClasses)}
      />

      <div className="space-y-2">
        <label
          htmlFor="academicYearId"
          className="block text-sm font-medium text-foreground"
        >
          Academic year <span className="text-danger">*</span>
        </label>
        <select
          id="academicYearId"
          name="academicYearId"
          required
          value={academicYearId}
          disabled={isPending}
          onChange={(event) => {
            setAcademicYearId(event.target.value);
            setSelectedSubjects({});
          }}
          className="w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm text-foreground outline-none focus:border-primary disabled:opacity-60"
        >
          <option value="" disabled>
            Select an academic year
          </option>
          {academicYears.map((year) => (
            <option key={year.id} value={year.id}>
              {year.name}
            </option>
          ))}
        </select>
        {state.fieldErrors?.academicYearId && (
          <p className="text-sm text-danger">
            {state.fieldErrors.academicYearId[0]}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <label
          htmlFor="name"
          className="block text-sm font-medium text-foreground"
        >
          Examination name <span className="text-danger">*</span>
        </label>
        <input
          id="name"
          name="name"
          type="text"
          required
          maxLength={100}
          defaultValue={initialData?.name ?? ""}
          placeholder="e.g. Midterm Examination"
          aria-invalid={Boolean(state.fieldErrors?.name)}
          disabled={isPending}
          className="w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-primary disabled:opacity-60"
        />
        {state.fieldErrors?.name && (
          <p className="text-sm text-danger">{state.fieldErrors.name[0]}</p>
        )}
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <label
            htmlFor="startDate"
            className="block text-sm font-medium text-foreground"
          >
            Start date <span className="text-muted-foreground">(optional)</span>
          </label>
          <input
            id="startDate"
            name="startDate"
            type="date"
            defaultValue={initialData?.startDate ?? ""}
            disabled={isPending}
            className="w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm text-foreground outline-none focus:border-primary disabled:opacity-60"
          />
          {state.fieldErrors?.startDate && (
            <p className="text-sm text-danger">
              {state.fieldErrors.startDate[0]}
            </p>
          )}
        </div>
        <div className="space-y-2">
          <label
            htmlFor="endDate"
            className="block text-sm font-medium text-foreground"
          >
            End date <span className="text-muted-foreground">(optional)</span>
          </label>
          <input
            id="endDate"
            name="endDate"
            type="date"
            defaultValue={initialData?.endDate ?? ""}
            disabled={isPending}
            className="w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm text-foreground outline-none focus:border-primary disabled:opacity-60"
          />
          {state.fieldErrors?.endDate && (
            <p className="text-sm text-danger">
              {state.fieldErrors.endDate[0]}
            </p>
          )}
        </div>
      </div>

      <fieldset className="space-y-3">
        <legend className="text-sm font-medium text-foreground">
          Classes and subjects <span className="text-danger">*</span>
        </legend>
        <p className="text-xs text-muted-foreground">
          Subject choices are limited to offerings for the selected academic
          year.
        </p>

        {!academicYearId ? (
          <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">
            Select an academic year to choose class subjects.
          </p>
        ) : sortedClassChoices.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">
            No subjects are currently offered to classes for this academic
            year.
          </p>
        ) : (
          <div className="space-y-4">
            {sortedClassChoices.map((classChoice) => (
              <section
                key={classChoice.id}
                className="rounded-lg border border-border p-4"
              >
                <h2 className="font-medium text-foreground">
                  {classChoice.name}
                </h2>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {classChoice.subjects.map((subject) => {
                    const checked =
                      selectedSubjects[classChoice.id]?.includes(subject.id) ??
                      false;

                    return (
                      <label
                        key={subject.id}
                        className={`flex items-start gap-3 rounded-lg border p-3 ${
                          checked
                            ? "border-primary bg-primary/5"
                            : "border-border"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            toggleSubject(classChoice.id, subject.id)
                          }
                          disabled={isPending}
                          className="mt-0.5 size-4 accent-primary"
                        />
                        <span>
                          <span className="block text-sm font-medium text-foreground">
                            {subject.name}
                          </span>
                          <span className="block text-xs text-muted-foreground">
                            {subject.code}
                            {!subject.isOffered && " · No longer offered"}
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )}
        {selectedUnavailableSubject && (
          <p className="text-sm text-danger">
            Uncheck configured subjects that are no longer offered before
            saving.
          </p>
        )}
        {state.fieldErrors?.classes && (
          <p className="text-sm text-danger">
            {state.fieldErrors.classes[0]}
          </p>
        )}
      </fieldset>

      {state.message && !state.success && (
        <div
          role="alert"
          className="rounded-lg border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger"
        >
          {state.message}
        </div>
      )}

      <div className="flex flex-col-reverse gap-3 border-t border-border pt-5 sm:flex-row sm:justify-end">
        <Link
          href="/management/exam"
          className="rounded-lg border border-border px-5 py-2.5 text-center text-sm font-medium text-foreground transition hover:bg-muted"
        >
          Cancel
        </Link>
        <button
          type="submit"
          disabled={
            isPending ||
            !academicYearId ||
            selectedClasses.length === 0 ||
            selectedUnavailableSubject
          }
          className="rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isPending
            ? mode === "edit"
              ? "Saving..."
              : "Creating..."
            : mode === "edit"
              ? "Save Changes"
              : "Create Draft"}
        </button>
      </div>
    </form>
  );
}
