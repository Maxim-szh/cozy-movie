'use client';
import {useState,useMemo} from 'react';
import {useAppData} from '@/hooks/use-app-data';
import {dayKey,paired,summarize} from '@/lib/insights';
import {Card} from '@/components/ui/card';

function calendar(year:number){
  const date=new Date(year,0,1,12);
  const offset=(date.getDay()+6)%7;
  const cells:string[]=[];
  while(date.getFullYear()===year){
    cells.push(dayKey(date));
    date.setDate(date.getDate()+1);
  }
  return {cells,offset};
}

export function Insights(){
  const {members,movies,ratings,state}=useAppData();
  const current=new Date().getFullYear();
  const [year,setYear]=useState(current);
  const [slide,setSlide]=useState(0);
  const [selected,setSelected]=useState('');
  const threshold=state?.favorites_threshold??8;
  const entries=useMemo(()=>paired(movies),[movies]);
  const all=useMemo(()=>summarize(entries,members,ratings,threshold),[entries,members,ratings,threshold]);
  const annual=useMemo(()=>summarize(entries.filter(e=>e.day.startsWith(year+'-')),members,ratings,threshold),[entries,members,ratings,threshold,year]);
  const years=Array.from(new Set([current,...entries.filter(e=>e.day).map(e=>Number(e.day.slice(0,4)))])).sort((a,b)=>b-a);
  const {cells,offset}=useMemo(()=>calendar(year),[year]);
  const time=(s:typeof all)=>s.known ? Math.floor(s.minutes/60)+' ч '+s.minutes%60+' мин':'—';
  const stories=[
    ['Вместе · '+annual.total,'Дни с кино · '+annual.days.size],
    [time(annual),'Известна длительность у '+annual.known+' из '+annual.total],
    [annual.best?.title??'Пока без лидера',annual.best?'Ваш фаворит · '+annual.best.score.toFixed(1)+' / 10':'Нужны оценки обоих'],
    ...annual.profiles.map(p=>[p.member.name,p.favorites[0]??'Пока нет любимого жанра',p.hits+' совместных фаворитов из '+p.rated+' предложений с двумя оценками'])
  ];
  const story=stories[slide]??stories[0]!;
  return <>
    <Card>
      <h2 className="font-display text-xl font-bold">Всё время вместе</h2>
      <div className="my-4 grid grid-cols-2 gap-3">
        <div><b className="text-2xl">{all.total}</b><p className="text-sm">Фильмов вдвоём</p></div>
        <div><b className="text-xl">{time(all)}</b><p className="text-sm">По длительности {all.known} из {all.total}</p></div>
      </div>
      <h3 className="font-bold">Чьи предложения понравились обоим</h3>
      <p className="my-2 text-xs">Учитываем фильмы с двумя оценками. Для попадания в любимые нужно по {threshold} из 10 или выше.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {all.profiles.map(p=><div key={p.member.id} className="rounded-2xl bg-blush/40 p-4">
          <b>{p.member.name}</b>
          <p>{p.hits} из {p.rated} {p.rated?' · '+Math.round(100*p.hits/p.rated)+'%':''}</p>
          <div className="my-2 h-2 overflow-hidden rounded-full bg-cream"><div className="h-full bg-accent" style={{width:100*p.hits/(p.rated||1)+'%'}}/></div>
          <p className="text-xs">Любимые жанры по личным оценкам</p>
          <p className="font-semibold">{p.favorites.join('  /  ')||'Нет данных'}</p>
        </div>)}
      </div>
    </Card>
    <div className="flex items-center justify-between">
      <h2 className="font-display text-xl font-bold">Наш год в кино</h2>
      <select className="rounded-full bg-blush px-4 py-2 font-bold" aria-label="Год" value={year} onChange={e=>{setYear(+e.target.value);setSlide(0);setSelected('');}}>
        {years.map(y=><option key={y}>{y}</option>)}
      </select>
    </div>
    <section className="year-reel" style={{backgroundPosition:slide*25+'% 50%'}}>
      <div className="flex gap-1">{stories.map((_,i)=><button aria-label={'Итог '+(i+1)} aria-pressed={slide===i} key={i} onClick={()=>setSlide(i)} className="flex-1 py-3"><span className={'block h-1 rounded-full '+(i<=slide?'bg-white':'bg-white/30')}/></button>)}</div>
      <div className="my-auto py-5" key={slide} aria-live="polite">
        <p className="text-sm font-bold uppercase tracking-widest">Cozy Movie · {year}</p>
        <h3 className="my-3 break-words font-display text-4xl font-extrabold">{story[0]}</h3>
        <p>{story.slice(1).join(' · ')}</p>
      </div>
      <div className="flex justify-between font-bold"><button disabled={!slide} className="p-2 disabled:opacity-40" onClick={()=>setSlide(slide-1)}>← Назад</button>
      <button className="p-2" onClick={()=>setSlide((slide+1)%stories.length)}>{slide===stories.length-1?'Сначала':'Дальше →'}</button></div>
    </section>
    <Card className="min-w-0">
      <h3 className="font-bold">Календарь просмотров · {year}</h3>
      <div className="my-3 overflow-x-auto">
        <div className="grid min-w-[740px] grid-flow-col grid-rows-7 gap-[3px]" style={{gridAutoColumns:'1fr',gridTemplateRows:'repeat(7,1fr)'}}>
          {cells.map((day,i)=>{
            const titles=annual.days.get(day)??[];
            const label=day.split('-').reverse().join('.')+' · '+(titles.join(', ')||'Нет просмотров');
            return <button key={day} disabled={!titles.length} aria-label={label} title={label} onClick={()=>setSelected(label)}
              className="aspect-square rounded-[3px] focus:ring" style={{gridRow:(offset+i)%7+1,gridColumn:Math.floor((offset+i)/7)+1,background:['rgb(var(--c-blush) / .55)','#ffc877','#e37a42','#a33728'][Math.min(3,titles.length)]}}/>;
          })}
        </div>
      </div>
      <p className="text-xs">Январь → декабрь · Строки с Пн по Вс · Чем темнее, тем больше фильмов</p>
      <p role="status" className="mt-2 text-sm">{selected||'Нажмите на цветной день, чтобы увидеть фильмы.'}</p>
    </Card>
  </>;
}
