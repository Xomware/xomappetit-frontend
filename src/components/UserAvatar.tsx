import type { PublicUserProfile } from '@/lib/users';

export function UserAvatar({ profile, size = 'md' }: { profile: PublicUserProfile | undefined; size?: 'sm' | 'md' }) {
  const initial = (profile?.displayName?.trim() || profile?.preferredUsername || '?').charAt(0);
  const box = size === 'sm' ? 'h-8 w-8 text-xs' : 'h-10 w-10 text-sm';
  return (
    <span className={`${box} rounded-full overflow-hidden bg-zinc-800 grid place-items-center shrink-0`} aria-hidden="true">
      {profile?.avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={profile.avatarUrl} alt="" className="h-full w-full object-cover" />
      ) : (
        <span className="h-full w-full grid place-items-center bg-gradient-to-br from-coral-500 to-flame-500 text-white font-black uppercase">
          {initial}
        </span>
      )}
    </span>
  );
}
