'use client';

import { useState } from 'react';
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
      <div className="relative flex flex-col gap-6">
        <AmbientDecor />

        <div className="rounded-xl2 bg-sunset-gradient px-6 py-5 shadow-glow">
          <h1 className="font-display text-2xl font-extrabold text-warm-white">⚙️ Настройки</h1>
        </div>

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
          <div className="flex flex-wrap gap-2">
            <Button variant={theme === 'system' ? 'primary' : 'secondary'} onClick={() => setTheme('system')} className="w-full">Как в системе</Button>
            <Button variant={theme === 'light' ? 'primary' : 'secondary'} onClick={() => setTheme('light')} className="flex-1">
              ☀️ Светлая
            </Button>
            <Button variant={theme === 'dark' ? 'primary' : 'secondary'} onClick={() => setTheme('dark')} className="flex-1">
              🌙 Тёмная
            </Button>
          </div>
        </Card>

        <Card>
          <h2 className="mb-3 font-display text-lg font-bold text-cocoa">Звук</h2>
          <div className="flex items-center justify-between gap-4">
            <p className="min-w-0 flex-1 text-sm text-cocoa-light">Звук в кино-лотерее: щелчок и перезвон при выигрыше</p>
            <button
              type="button"
              role="switch"
              aria-checked={state?.sound_enabled ?? false}
              onClick={() => setSoundEnabled(!(state?.sound_enabled ?? false))}
              className={`relative h-6 w-11 shrink-0 rounded-full transition-colors duration-200 ${
                state?.sound_enabled ? 'bg-sunset-gradient' : 'bg-blush'
              }`}
            >
              <span
                className={`absolute left-1 top-1 h-4 w-4 rounded-full bg-warm-white shadow-sticker transition-transform duration-200 ${
                  state?.sound_enabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </Card>
      </div>
    </PageScroll>
  );
}
