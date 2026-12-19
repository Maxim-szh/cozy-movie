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
  return <Card>
    <h2 className="font-display text-lg font-bold">Коллекция и копии</h2>
    <p className="my-3 text-sm">В JSON входят фильмы, оценки и заметки в порядке профилей {members.map(m=>m.name).join(' → ')}. Постеры сохраняются ссылками.</p>
    <div className="flex flex-wrap gap-3">
      <a href="/api/collection" download="cozy-movie.json" className="rounded-full bg-blush px-4 py-2 font-bold">Скачать JSON</a>
      <label className="cursor-pointer rounded-full bg-blush px-4 py-2 font-bold focus-within:ring">{busy?'Импорт…':'Импорт JSON'}
        <input className="sr-only" type="file" accept=".json,application/json" disabled={busy} onChange={e=>{
          const file=e.target.files?.[0]; e.target.value=''; if(file) void restore(file);
        }}/>
      </label>
    </div>
    <p role="status">{message}</p>
    <p className="mt-3 text-xs text-cocoa-light">На сервере в data/backups хранятся до семи ежедневных копий базы и копия перед последним импортом.</p>
  </Card>;
}
