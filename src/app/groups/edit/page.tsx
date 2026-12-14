'use client';
import { Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth, useRequireAuth } from '@/lib/auth-context';
import { editGroup, useGroup } from '@/lib/hooks';
import { GroupForm, GroupFormValues } from '@/components/GroupForm';
import { ErrorState } from '@/components/StateCards';
import Loader from '@/components/Loader';

export default function EditGroupPage() {
  return (
    <Suspense fallback={<Loader caption="loading group…" />}>
      <EditGroup />
    </Suspense>
  );
}

function EditGroup() {
  const id = useSearchParams().get('id');
  const router = useRouter();
  const { user } = useAuth();
  const { isAuthenticated, isLoading: authLoading } = useRequireAuth();
  const { board, isLoading, error, retry } = useGroup(id, null);

  if (authLoading || !isAuthenticated) return <Loader caption="heating up…" />;
  const backHref = id ? `/groups/view?id=${encodeURIComponent(id)}` : '/groups';
  const shell = (children: React.ReactNode) => (
    <main className="max-w-xl mx-auto px-4 py-4 space-y-5">
      <Link href={backHref} className="inline-flex items-center min-h-11 text-sm font-semibold text-coral-400 hover:text-coral-300 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-coral-400/50">
        &larr; Back
      </Link>
      {children}
    </main>
  );

  if (!id) return shell(<ErrorState title="No group picked." error={null} />);
  if (isLoading) return <Loader caption="loading group…" />;
  if (error || !board) return shell(<ErrorState title="Couldn’t load this group." error={error} onRetry={retry} />);
  const { group } = board;
  if (group.ownerId !== user?.sub) return shell(<ErrorState title="Only the group’s owner can edit it." error={null} />);

  const initial: GroupFormValues = { name: group.name, memberIds: group.memberIds.filter((m) => m !== group.ownerId) };

  return shell(
    <GroupForm
      title="Edit group"
      submitLabel="Save"
      cancelHref={backHref}
      initial={initial}
      onSubmit={async ({ name, memberIds }) => {
        const addIds = memberIds.filter((m) => !initial.memberIds.includes(m));
        const removeIds = initial.memberIds.filter((m) => !memberIds.includes(m));
        if (name !== group.name || addIds.length || removeIds.length) {
          await editGroup({
            groupId: group.groupId,
            ...(name !== group.name ? { name } : {}),
            ...(addIds.length ? { addIds } : {}),
            ...(removeIds.length ? { removeIds } : {}),
          });
        }
        router.replace(backHref);
      }}
    />,
  );
}
