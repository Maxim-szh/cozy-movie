'use client';

import { SectionHeader } from '@/components/layout/main-nav';
import { useState } from 'react';
import type { AvatarKey } from '@/types/domain';
import { useRouter } from 'next/navigation';
import { useActiveProfile } from '@/hooks/use-active-profile';
import { useAppData } from '@/hooks/use-app-data';
import { useTheme } from '@/hooks/use-theme';
import { CollectionTools } from '@/components/collection-tools';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Avatar } from '@/components/characters/avatar';
import { PageScroll } from '@/components/layout/page-scroll';

export default function SettingsPage() {
  const router = useRouter();
  const { memberId, clear } = useActiveProfile();
  const { members, state, refresh } = useAppData();
  const { theme, setTheme } = useTheme();

  const me = members.find((m) => m.id === memberId);

  const [draft, setDraft] = useState<{name: string; avatarKey: AvatarKey} | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);

  async function saveProfile() {
    if (!me || !draft?.name.trim() || saving) return;
    setSaving(true);
    setError(false);
    try {
      const response = await fetch('/api/members/' + me.id, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(draft),
      });
      if (!response.ok) throw new Error();
      await refresh();
      setDraft(null);
    } catch { setError(true); }
    finally { setSaving(false); }
  }

  function handleSwitchProfile() {
    clear();
    router.push('/');
  }

  async function setSoundEnabled(value: boolean) {
    await fetch('/api/state', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ soundEnabled: value }),
    });
    await refresh();
  }

  return (
    <PageScroll>
      <div className="mx-auto flex max-w-2xl flex-col gap-4">

        <SectionHeader />

        <Card className="flex flex-col items-center gap-3 text-center">
          {draft ? <form className="grid w-full max-w-sm gap-4" onSubmit={event => { event.preventDefault(); void saveProfile(); }}>
            <div className="flex justify-center gap-4">
              {(['amber', 'sky'] as const).map((avatarKey, index) => (
                <button key={avatarKey} type="button" aria-label={index ? 'Голубой аватар' : 'Янтарный аватар'}
                  aria-pressed={draft.avatarKey === avatarKey} onClick={() => setDraft({ ...draft, avatarKey })}
                  className="rounded-3xl p-2 aria-pressed:bg-blush/40 aria-pressed:ring-2 aria-pressed:ring-accent">
                  <Avatar avatarKey={avatarKey} className="h-24 w-24" />
                </button>
              ))}
            </div>
            <input aria-label="Имя" maxLength={40} value={draft.name} onChange={event => setDraft({...draft, name: event.target.value})}
              className="min-w-0 rounded-2xl bg-cream p-3 text-center text-base text-cocoa" />
            {error && <p role="alert">Не удалось сохранить профиль</p>}
            <Button type="submit" disabled={saving || !draft.name.trim()}>Сохранить</Button>
            <Button type="button" variant="ghost" disabled={saving} onClick={() => setDraft(null)}>Отмена</Button>
          </form> : <>
          <div className="flex w-full items-center gap-4 text-left">
          {me && <Avatar avatarKey={me.avatar_key} className="h-16 w-16 shrink-0" />}
          <div>
            <p className="text-sm text-cocoa-light">Мой профиль</p>
            <p className="break-all font-display text-2xl font-bold text-cocoa">{me?.name ?? '—'}</p>
          </div>
          </div>
          <div className="cozy-options w-full">
          {me && <button type="button" onClick={() => { setError(false); setDraft({ name: me.name, avatarKey: me.avatar_key }); }}>Изменить</button>}
          <button type="button" onClick={handleSwitchProfile}>Сменить профиль</button>
          </div>
          </>}
        </Card>

        <Card>
          <h2 className="mb-3 font-display text-lg font-bold text-cocoa">Тема оформления</h2>
          <div className="cozy-options" role="group" aria-label="Тема">
            {(['system', 'light', 'dark'] as const).map((value, index) => (
              <button key={value} aria-pressed={theme === value} onClick={() => setTheme(value)}>
                {['Система', 'Светлая', 'Тёмная'][index]}
              </button>
            ))}
          </div>
          <div className="mt-5 flex items-center justify-between gap-5 border-t border-blush pt-4">
            <div>
              <h2 className="font-display text-lg font-bold">Звук автомата</h2>
              <p className="text-sm text-cocoa-light">Для обоих профилей</p>
            </div>
            <button type="button" role="switch" aria-label="Звук автомата" aria-checked={!!state?.sound_enabled}
              onClick={()=>setSoundEnabled(!state?.sound_enabled)} className="cozy-switch"><span/></button>
          </div>
        </Card>
        <CollectionTools />
      </div>
    </PageScroll>
  );
}
