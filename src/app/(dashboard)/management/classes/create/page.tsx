import { prisma } from "@/src/lib/prisma";
import CreateSectionForm from "@/src/modules/classes/components/admin/create-section";


export default async function CreateSectionPage() {
  const classes = await prisma.class.findMany({
    select: {
      id: true,
      name: true,
    },
    orderBy: {
      sortOrder: "asc",
    },
  });

  return <CreateSectionForm classes={classes} />;
}