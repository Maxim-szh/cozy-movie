import type { AvatarKey } from '@/types/domain';

export function Avatar({ avatarKey, className }: { avatarKey: AvatarKey; className?: string }) {
  const amber = avatarKey === 'amber';
  return (
    <svg viewBox="0 0 96 96" className={className} aria-hidden="true">
      <circle cx="48" cy="48" r="46" fill={amber ? '#ffe4b9' : '#ccebf3'} />
      <g fill={amber ? '#a44724' : '#295d75'}>
        <circle cx="48" cy="34" r="17" />
        <path d="M17 76C20 44 76 44 79 76Q48 98 17 76Z" />
      </g>
    </svg>
  );
}
