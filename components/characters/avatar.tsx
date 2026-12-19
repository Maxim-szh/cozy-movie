import type { AvatarKey } from '@/types/domain';

export function Avatar({ avatarKey, className, mood }: { avatarKey: AvatarKey; className?: string; mood?: string }) {
  const amber = avatarKey === 'amber';
  return (
    <svg viewBox="0 0 96 96" className={className} aria-hidden="true">
      <circle cx="48" cy="48" r="46" fill={amber ? '#ffe4b9' : '#ccebf3'} />
      <g fill={amber ? '#a44724' : '#295d75'}>
        <circle cx="48" cy="34" r="17" />
        <path d="M17 76C20 44 76 44 79 76Q48 98 17 76Z" />
      </g>
      <g className="cozy-eyes" fill="#fff5de">
        {mood==='sleepy'?<path d="M37 33q4 5 8 0m6 0q4 5 8 0" fill="none" stroke="#fff5de" strokeWidth="2"/>:
          <><circle cx="41" cy="33" r="2.6"/><circle cx="55" cy="33" r="2.6"/></>}
      </g>
      <path d={mood==='excited'?'M41 39Q48 50 55 39Z':'M44 40Q48 44 52 40'} fill="#fff5de" stroke="#fff5de" strokeWidth="2"/>
    </svg>
  );
}
