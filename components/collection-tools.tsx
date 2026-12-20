'use client';
import {useState} from 'react';
import {Card} from '@/components/ui/card';
import {useAppData} from '@/hooks/use-app-data';

export function CollectionTools(){
  const {refresh,members}=useAppData();
  const [message,setMessage]=useState('');
  const [busy,setBusy]=useState(false);
  async function restore(file:File){
    if(file.size>16777216) return setMessage('Файл больше 16 МБ.');
    if(!confirm('Добавить новые фильмы и их оценки? Профили сопоставляются по порядку. Существующие записи сохранятся.')) return;
    setBusy(true);
    try{
      const response=await fetch('/api/collection',{method:'POST',headers:{'Content-Type':'application/json'},body:file});
      if(!response.ok) throw Error();
      const {count,skipped}=await response.json();
      setMessage('Добавлено '+count+' · Пропущено '+skipped);
      await refresh();
    }catch{setMessage('Импорт не удался. Проверьте файл и подключение к серверу.');}
    finally{setBusy(false);}
  }
  return <Card className="p-0">
    <details className="advanced">
      <summary>Расширенные настройки</summary>
      <div className="border-t border-blush p-4">
    <h2 className="font-display text-lg font-bold">Перенос коллекции</h2>
    <p className="my-3 text-sm">Фильмы, оценки и заметки сохраняются в JSON. Порядок профилей {members.map(m=>m.name).join(' → ')}. Постеры сохраняются ссылками.</p>
    <div className="grid grid-cols-2 gap-2 text-center text-sm">
      <a href="/api/collection" download="cozy-movie.json" className="rounded-2xl bg-blush/70 px-2 py-3 font-bold">↓ Экспорт JSON</a>
      <label className="cursor-pointer rounded-2xl bg-blush/70 px-2 py-3 font-bold focus-within:ring">{busy?'Импорт…':'↑ Импорт JSON'}
        <input className="sr-only" type="file" accept=".json,application/json" disabled={busy} onChange={e=>{
          const file=e.target.files?.[0]; e.target.value=''; if(file) void restore(file);
        }}/>
      </label>
    </div>
    <p role="status">{message}</p>
    <h3 className="mb-1 mt-5 font-bold">Резервные копии</h3>
    <p className="text-sm text-cocoa-light">Сервер хранит до семи ежедневных копий базы и одну перед последним импортом в папке <code>data/backups</code>.</p>
      </div>
    </details>
  </Card>;
}
