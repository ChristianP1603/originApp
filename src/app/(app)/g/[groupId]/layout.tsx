import { requireGroup } from "@/lib/auth/dal";
import { GroupNav } from "@/components/layout/group-nav";

export default async function GroupLayout({
  children,
  params,
}: LayoutProps<"/g/[groupId]">) {
  const { groupId } = await params;
  const { group } = await requireGroup(groupId);

  return (
    <>
      <div className="border-b bg-card">
        <p className="mx-auto w-full max-w-3xl truncate px-4 py-2 text-sm text-muted-foreground">
          {group.name}
        </p>
      </div>
      <GroupNav groupId={group.id} />
      <main className="mx-auto w-full max-w-3xl flex-1 p-4 pb-24 sm:pb-4">
        {children}
      </main>
    </>
  );
}
