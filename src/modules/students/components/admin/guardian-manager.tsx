"use client";

import {
  useActionState,
  useEffect,
  useRef,
  useState,
  useTransition,
  type FormEvent,
} from "react";
import { useRouter } from "next/navigation";

import {
  createStudentGuardianAction,
  removeStudentGuardianAction,
  searchGuardiansAction,
  updateStudentGuardianAction,
  type GuardianSearchResult,
  type StudentActionState,
} from "../../actions/student.actions";

type GuardianRelationship = {
  relationship: string | null;
  isPrimary: boolean;
  isEmergencyContact: boolean;
  guardian: {
    id: string;
    firstName: string;
    lastName: string | null;
    phone: string;
    email: string | null;
  };
};

type GuardianManagerProps = {
  studentId: string;
  guardians: GuardianRelationship[];
};

const initialState: StudentActionState = { success: false, message: "" };

function GuardianRelationshipForm({
  studentId,
  item,
}: {
  studentId: string;
  item: GuardianRelationship;
}) {
  const router = useRouter();
  const [state, formAction, isPending] = useActionState(
    updateStudentGuardianAction,
    initialState,
  );

  useEffect(() => {
    if (state.success) router.refresh();
  }, [router, state.success]);

  const name = [item.guardian.firstName, item.guardian.lastName]
    .filter(Boolean)
    .join(" ");

  return (
    <form
      action={formAction}
      className="grid gap-3 rounded-lg border border-border p-4 lg:grid-cols-[1fr_180px_auto_auto_auto]"
    >
      <input type="hidden" name="studentId" value={studentId} />
      <input type="hidden" name="guardianId" value={item.guardian.id} />
      <div>
        <p className="font-medium text-foreground">{name}</p>
        <p className="text-sm text-muted-foreground">
          {item.guardian.phone}
          {item.guardian.email ? ` · ${item.guardian.email}` : ""}
        </p>
      </div>
      <input
        name="relationship"
        defaultValue={item.relationship ?? ""}
        maxLength={50}
        aria-label={`${name} relationship`}
        placeholder="Relationship"
        className="rounded-lg border border-border bg-surface px-3 py-2 text-sm"
      />
      <label className="flex items-center gap-2 text-sm text-foreground">
        <input
          type="checkbox"
          name="isPrimary"
          defaultChecked={item.isPrimary}
          className="accent-primary"
        />
        Primary
      </label>
      <label className="flex items-center gap-2 text-sm text-foreground">
        <input
          type="checkbox"
          name="isEmergencyContact"
          defaultChecked={item.isEmergencyContact}
          className="accent-primary"
        />
        Emergency
      </label>
      <button
        type="submit"
        disabled={isPending}
        className="rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-muted disabled:opacity-50"
      >
        {isPending ? "Saving..." : "Save"}
      </button>
      {state.message && (
        <p
          role={state.success ? "status" : "alert"}
          className={`text-sm ${state.success ? "text-success" : "text-danger"} lg:col-span-full`}
        >
          {state.message}
        </p>
      )}
    </form>
  );
}

export default function GuardianManager({
  studentId,
  guardians,
}: GuardianManagerProps) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const searchRequestId = useRef(0);
  const [results, setResults] = useState<GuardianSearchResult>({
    success: true,
    message: "",
    guardians: [],
  });
  const [selectedGuardianId, setSelectedGuardianId] = useState("");
  const [removeState, setRemoveState] = useState<StudentActionState>(initialState);
  const [isSearching, startSearch] = useTransition();
  const [isRemoving, startRemove] = useTransition();
  const [addState, setAddState] = useState(initialState);
  const [isAdding, startAdd] = useTransition();

  useEffect(() => {
    const requestId = ++searchRequestId.current;
    if (search.trim().length < 2) {
      return () => {
        searchRequestId.current += 1;
      };
    }

    const timer = setTimeout(() => {
      startSearch(async () => {
        const result = await searchGuardiansAction({
          studentId,
          search: search.trim(),
        });
        if (requestId === searchRequestId.current) {
          setResults(result);
        }
      });
    }, 250);

    return () => {
      clearTimeout(timer);
      if (requestId === searchRequestId.current) {
        searchRequestId.current += 1;
      }
    };
  }, [search, studentId]);

  function addGuardian(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);

    startAdd(async () => {
      const result = await createStudentGuardianAction(initialState, formData);
      setAddState(result);
      if (result.success) {
        setSearch("");
        setSelectedGuardianId("");
        router.refresh();
      }
    });
  }

  function handleSearchChange(value: string) {
    setSearch(value);
    setResults({ success: true, message: "", guardians: [] });
    setSelectedGuardianId("");
    setAddState(initialState);
    setRemoveState(initialState);
  }

  function removeRelationship(guardianId: string, guardianName: string) {
    if (!window.confirm(`Remove ${guardianName} from this student's guardians?`)) {
      return;
    }

    startRemove(async () => {
      const formData = new FormData();
      formData.set("studentId", studentId);
      formData.set("guardianId", guardianId);
      const result = await removeStudentGuardianAction(formData);
      setRemoveState(result);
      if (result.success) router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      {guardians.length > 0 ? (
        <div className="space-y-3">
          {guardians.map((item) => (
            <div key={item.guardian.id} className="space-y-2">
              <GuardianRelationshipForm studentId={studentId} item={item} />
              <button
                type="button"
                disabled={isRemoving}
                onClick={() =>
                  removeRelationship(
                    item.guardian.id,
                    [item.guardian.firstName, item.guardian.lastName]
                      .filter(Boolean)
                      .join(" "),
                  )
                }
                className="text-sm font-medium text-danger hover:underline disabled:opacity-50"
              >
                Remove relationship
              </button>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          No guardians are currently associated with this student.
        </p>
      )}

      {(removeState.message || addState.message) && (
        <p
          role={
            removeState.success || addState.success ? "status" : "alert"
          }
          className={`text-sm ${
            removeState.success || addState.success
              ? "text-success"
              : "text-danger"
          }`}
        >
          {removeState.message || addState.message}
        </p>
      )}

      <div className="rounded-lg border border-border p-4">
        <h3 className="font-medium text-foreground">Associate an existing guardian</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Search by guardian name, phone, or email. Only unassociated records are shown.
        </p>
        <input
          value={search}
          onChange={(event) => {
            handleSearchChange(event.target.value);
          }}
          placeholder="Search guardians..."
          className="mt-3 w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm"
        />
        {search.trim().length >= 2 && (
          <div className="mt-2 max-h-48 overflow-y-auto rounded-lg border border-border">
            {isSearching ? (
              <p className="p-3 text-sm text-muted-foreground">Searching...</p>
            ) : results.message ? (
              <p role="alert" className="p-3 text-sm text-danger">
                {results.message}
              </p>
            ) : results.guardians.length > 0 ? (
              results.guardians.map((guardian) => {
                const name = [guardian.firstName, guardian.lastName]
                  .filter(Boolean)
                  .join(" ");
                return (
                  <button
                    type="button"
                    key={guardian.id}
                    aria-pressed={selectedGuardianId === guardian.id}
                    onClick={() => setSelectedGuardianId(guardian.id)}
                    className={`block w-full border-b border-border px-3 py-2 text-left last:border-0 hover:bg-muted ${
                      selectedGuardianId === guardian.id ? "bg-primary/10" : ""
                    }`}
                  >
                    <span className="block text-sm font-medium text-foreground">
                      {name}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {guardian.phone}
                      {guardian.email ? ` · ${guardian.email}` : ""}
                    </span>
                  </button>
                );
              })
            ) : (
              <p className="p-3 text-sm text-muted-foreground">
                No matching unassociated guardians found.
              </p>
            )}
          </div>
        )}

        {selectedGuardianId && (
          <form onSubmit={addGuardian} className="mt-4 grid gap-3 sm:grid-cols-2">
            <input type="hidden" name="studentId" value={studentId} />
            <input
              type="hidden"
              name="guardianId"
              value={selectedGuardianId}
            />
            <label className="space-y-1 text-sm text-foreground">
              <span>Relationship</span>
              <input
                name="relationship"
                maxLength={50}
                placeholder="e.g. Mother"
                className="w-full rounded-lg border border-border bg-surface px-3 py-2"
              />
            </label>
            <div className="flex flex-wrap items-end gap-4 pb-2">
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="isPrimary" className="accent-primary" />
                Primary
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  name="isEmergencyContact"
                  className="accent-primary"
                />
                Emergency
              </label>
            </div>
            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={isAdding}
                className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
              >
                {isAdding ? "Adding..." : "Add Guardian"}
              </button>
            </div>
            {addState.message && !addState.success && (
              <p role="alert" className="text-sm text-danger sm:col-span-2">
                {addState.message}
              </p>
            )}
          </form>
        )}
      </div>
    </div>
  );
}
