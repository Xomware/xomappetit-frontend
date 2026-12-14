'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRequireAuth } from '@/lib/auth-context';
import { createGroup } from '@/lib/hooks';
import { GroupForm } from '@/components/GroupForm';
import Loader from '@/components/Loader';

export default function NewGroupPage() {
  const router = useRouter();
  const { isAuthenticated, isLoading: authLoading } = useRequireAuth();

  if (authLoading || !isAuthenticated) return <Loader caption="heating up…" />;

  return (
    <main className="max-w-xl mx-auto px-4 py-4 space-y-5">
      <Link href="/groups" className="inline-flex items-center min-h-11 text-sm font-semibold text-coral-400 hover:text-coral-300 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-coral-400/50">
        &larr; Groups
      </Link>
      <GroupForm
        title="New group"
        submitLabel="Create group"
        cancelHref="/groups"
        onSubmit={async ({ name, memberIds }) => {
          const group = await createGroup(name, memberIds);
          router.replace(`/groups/view?id=${encodeURIComponent(group.groupId)}`);
        }}
      />
    </main>
  );
}
