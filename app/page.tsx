'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useActiveProfile } from '@/hooks/use-active-profile';
import { useAppData } from '@/hooks/use-app-data';
import { Avatar } from '@/components/characters/avatar';
import { AmbientDecor } from '@/components/decor/ambient-decor';

export default function ProfilePickerPage() {
  const router = useRouter();
  const { memberId, loading, setMemberId, clear } = useActiveProfile();
  const { members, loading: dataLoading, disconnected, refresh } = useAppData(60000);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  async function createProfiles(form: HTMLFormElement) {
    if (saving) return;
    const data = new FormData(form);
    setSaving(true);
    setError('');
    try {
      const result = await fetch('/api/setup', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify([data.get('first'), data.get('second')]),
      });
      if (result.status === 400) setError('Введите два разных имени.');
      else if (result.ok || result.status === 409) await refresh();
      else throw new Error();
    } catch { setError('Не удалось создать профили. Проверьте соединение.'); }
    finally { setSaving(false); }
  }

  useEffect(() => {
    if (loading || dataLoading || disconnected || !memberId) return;
    if (members.some(m => m.id === memberId)) {
      router.replace('/home');
    } else clear();
  }, [loading, memberId, router, members, dataLoading, disconnected, clear]);

  if (loading || dataLoading) {
    return <main className="app-scroll flex min-h-screen items-center justify-center text-cocoa-light">Загружаем ваше кино 🍿</main>;
  }

  return (
    <main className="app-scroll relative flex h-full flex-col items-center gap-10 overflow-x-hidden px-6 py-8 text-center">
      <AmbientDecor />

      <div className="mt-auto shrink-0 space-y-3">
        <h1 className="flex items-center justify-center gap-3 font-display text-4xl font-extrabold md:text-5xl">
          <span aria-hidden className="h-12 w-12 rounded-2xl bg-[url('/icons/icon-192.png')] bg-cover" />
          <span className="shimmer-text">Наше кино</span>
        </h1>
        <p className="text-lg text-cocoa-light">{members.length ? 'Кто сейчас смотрит?' : 'Создайте два профиля для совместного просмотра'}</p>
      </div>

      <div className="mb-auto flex shrink-0 flex-col gap-5 sm:flex-row">
        {disconnected && !members.length && (
          <button onClick={refresh} className="rounded-xl2 bg-blush p-5 font-semibold">
            Нет связи с сервером. Повторить
          </button>
        )}
        {!disconnected && !members.length && (
          <form onSubmit={event => { event.preventDefault(); void createProfiles(event.currentTarget); }}
            className="grid w-[min(82vw,360px)] gap-5 rounded-3xl bg-warm-white p-5 text-left shadow-soft">
            {(['amber', 'sky'] as const).map((key, index) => (
              <label key={key} className="flex items-center gap-3">
                <Avatar avatarKey={key} className="h-12 w-12 shrink-0" />
                <input required maxLength={40} name={index ? 'second' : 'first'} aria-label={'Имя ' + (index + 1)}
                  placeholder={index ? 'Второе имя' : 'Первое имя'} className="min-w-0 flex-1 rounded-xl bg-cream p-3 text-base" />
              </label>
            ))}
            {error && <p role="alert">{error}</p>}
            <button disabled={saving} className="rounded-2xl bg-sunset-gradient p-3 font-bold text-white">
              {saving ? 'Сохраняем…' : 'Создать профили'}
            </button>
          </form>
        )}
        {members.map((m) => (
          <button
            key={m.id}
            onClick={() => {
              setMemberId(m.id);
              router.push('/home');
            }}
            className="group flex w-64 flex-col items-center gap-4 rounded-xl2 bg-warm-white/90 p-8 shadow-soft transition-all duration-200 hover:-translate-y-1 hover:shadow-glow"
          >
            <Avatar avatarKey={m.avatar_key} className="h-28 w-28 transition-transform group-hover:scale-105" />
            <span className="font-display text-2xl font-bold text-cocoa">Я {m.name}</span>
          </button>
        ))}
      </div>
    </main>
  );
}
