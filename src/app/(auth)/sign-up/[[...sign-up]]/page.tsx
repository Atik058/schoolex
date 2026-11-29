import { Suspense } from "react";
import AcceptInvitationForm from "./AcceptInvitationForm";

type SignUpPageProps = {
  searchParams: Promise<{
    __clerk_ticket?: string | string[];
  }>;
};

async function InvitationContent({
  searchParams,
}: SignUpPageProps) {
  const params = await searchParams;

  const rawTicket = params.__clerk_ticket;

  const ticket = Array.isArray(rawTicket)
    ? rawTicket[0] ?? null
    : rawTicket ?? null;

  return <AcceptInvitationForm ticket={ticket} />;
}

export default function SignUpPage({
  searchParams,
}: SignUpPageProps) {
  return (
    <div className="min-h-screen">
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center">
            Loading invitation...
          </div>
        }
      >
        <InvitationContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}