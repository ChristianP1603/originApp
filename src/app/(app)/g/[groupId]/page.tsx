import { redirect } from "next/navigation";

export default async function GroupIndexPage({
  params,
}: PageProps<"/g/[groupId]">) {
  const { groupId } = await params;
  redirect(`/g/${groupId}/pinnwand`);
}
