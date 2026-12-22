import { UserRound } from "lucide-react";

import { DetailItem, SectionHeading } from "./guardian-detail-primitives";

type GuardianRelationship = {
  relationship: string | null;
  isPrimary: boolean;
  isEmergencyContact: boolean;
  profile: {
    firstName: string;
    lastName: string | null;
    phone: string;
    email: string | null;
    address: string | null;
    occupation: string | null;
  } | null;
};

type GuardianInformationProps = {
  guardians: GuardianRelationship[];
};

export default function GuardianInformation({
  guardians,
}: GuardianInformationProps) {
  return (
    <section className="rounded-card border border-border bg-surface shadow-sm">
      <SectionHeading icon={UserRound} title="Guardian Information" />
      <div className="divide-y divide-border">
        {guardians.map((relationship, index) => (
          <div key={index} className="p-5">
            {relationship.profile ? (
              <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
                <DetailItem
                  label="Name"
                  value={[
                    relationship.profile.firstName,
                    relationship.profile.lastName,
                  ].filter(Boolean).join(" ")}
                />
                <DetailItem
                  label="Relationship"
                  value={relationship.relationship}
                />
                <DetailItem label="Phone" value={relationship.profile.phone} />
                <DetailItem label="Email" value={relationship.profile.email} />
                <DetailItem label="Address" value={relationship.profile.address} />
                <DetailItem
                  label="Occupation"
                  value={relationship.profile.occupation}
                />
                <DetailItem
                  label="Primary Guardian"
                  value={relationship.isPrimary ? "Yes" : "No"}
                />
                <DetailItem
                  label="Emergency Contact"
                  value={relationship.isEmergencyContact ? "Yes" : "No"}
                />
              </div>
            ) : (
              <div className="grid gap-x-8 gap-y-5 sm:grid-cols-3">
                <DetailItem
                  label="Relationship"
                  value={relationship.relationship}
                />
                <DetailItem
                  label="Primary Guardian"
                  value={relationship.isPrimary ? "Yes" : "No"}
                />
                <DetailItem
                  label="Emergency Contact"
                  value={relationship.isEmergencyContact ? "Yes" : "No"}
                />
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
