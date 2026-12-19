'use client';

import { SectionHeader } from '@/components/layout/main-nav';
import { useEffect, useState } from 'react';
import type { AvatarKey } from '@/types/domain';
import { useRouter } from 'next/navigation';
import { useActiveProfile } from '@/hooks/use-active-profile';
import { useAppData } from '@/hooks/use-app-data';
import { useTheme } from '@/hooks/use-theme';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Avatar } from '@/components/characters/avatar';
import { AmbientDecor } from '@/components/decor/ambient-decor';
import { PageScroll } from '@/components/layout/page-scroll';

export default function SettingsPage() {
  const router = useRouter();
  const { memberId, clear } = useActiveProfile();
  const { members, state, refresh } = useAppData();
  const { theme, setTheme } = useTheme();

  const [motion, setMotion] = useState('system');
  useEffect(() => {
    const saved = localStorage.getItem('cmr:full-motion');
    if (saved === 'yes' || saved === 'no') setMotion(saved);
    localStorage.removeItem('cmr:tilt');
  }, []);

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
      <div className="relative flex flex-col gap-4">
        <AmbientDecor />

        <SectionHeader />

        <Card className="flex flex-col items-center gap-4 py-8 text-center">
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
          {me && <Avatar avatarKey={me.avatar_key} className="h-28 w-28 shrink-0" />}
          <div>
            <p className="text-sm text-cocoa-light">Сейчас на этом устройстве:</p>
            <p className="font-display text-2xl font-bold text-cocoa">{me?.name ?? '—'}</p>
          </div>
          {me && <Button variant="secondary" onClick={() => { setError(false); setDraft({ name: me.name, avatarKey: me.avatar_key }); }}>Изменить профиль</Button>}
          <Button variant="ghost" onClick={handleSwitchProfile}>
            Сменить профиль на этом устройстве
          </Button>
          </>}
        </Card>

        <Card>
          <h2 className="mb-3 font-display text-lg font-bold text-cocoa">Внешний вид</h2>
          <div className="cozy-options" role="group" aria-label="Тема">
            {(['system', 'light', 'dark'] as const).map((value, index) => (
              <button key={value} aria-pressed={theme === value} onClick={() => setTheme(value)}>
                {['Система', 'Светлая', 'Тёмная'][index]}
              </button>
            ))}
          </div>
        </Card>

        <Card>
          <h2 className="mb-3 font-display text-lg font-bold text-cocoa">Движение шаров</h2>
          <div className="cozy-options" role="group" aria-label="Вращение шаров">
            {(['system', 'yes', 'no'] as const).map((value, index) => (
              <button key={value} aria-pressed={motion === value} onClick={() => {
                localStorage.setItem('cmr:full-motion', value);
                setMotion(value);
              }}>{['Система', 'Вкл.', 'Выкл.'][index]}</button>
            ))}
          </div>
          <p className="mt-3 text-sm text-cocoa-light">В режиме «Система» вращение зависит от настройки уменьшения движения на устройстве.</p>
        </Card>

        <Card>
          <h2 className="mb-3 font-display text-lg font-bold text-cocoa">Звук</h2>
          <p className="mb-3 text-sm text-cocoa-light">Перекатывание шаров, щелчок и звон при выборе фильма.</p>
          <div className="cozy-options" role="group" aria-label="Звук автомата">
            <button aria-pressed={!state?.sound_enabled} onClick={() => setSoundEnabled(false)}>Выкл.</button>
            <button aria-pressed={!!state?.sound_enabled} onClick={() => setSoundEnabled(true)}>Вкл.</button>
          </div>
        </Card>
      </div>
    </PageScroll>
  );
}
