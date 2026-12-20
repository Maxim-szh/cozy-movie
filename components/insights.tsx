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
  const [annualView,setAnnualView]=useState(false);
  const [year,setYear]=useState(current);
  const [slide,setSlide]=useState(0);
  const [selected,setSelected]=useState('');
  const threshold=state?.favorites_threshold??8;
  const entries=useMemo(()=>paired(movies),[movies]);
  const all=useMemo(()=>summarize(entries,members,ratings,threshold),[entries,members,ratings,threshold]);
  const annual=useMemo(()=>summarize(entries.filter(e=>e.day.startsWith(year+'-')),members,ratings,threshold),[entries,members,ratings,threshold,year]);
  const years=Array.from(new Set([current,...entries.filter(e=>e.day).map(e=>Number(e.day.slice(0,4)))])).sort((a,b)=>b-a);
  const {cells,offset}=useMemo(()=>calendar(year),[year]);
  const time = (minutes:number) => Math.floor(minutes/60)+' ч '+minutes%60+' мин';
  const stories = [
    ['Вместе в кино', String(annual.total), 'Дней с кино · '+annual.days.size],
    ...(annual.known ? [['Время за кино', time(annual.minutes), 'По длительности '+annual.known+' из '+annual.total+' фильмов']] : []),
    ...(annual.best ? [['Фильм года',annual.best.title,'Средняя оценка · '+annual.best.score.toFixed(1)]] : []),
    ...annual.profiles.filter(p=>p.rated || p.favorites.length).map(p=>[
      p.member.name, p.favorites[0] || 'Общие фавориты',
      'Понравились обоим · '+p.hits+' из '+p.rated+' предложений с двумя оценками'
    ])
  ];
  const currentSlide = Math.min(slide,stories.length-1);
  const story = stories[currentSlide]!;
  const average = ratings.length ? (ratings.reduce((sum,r)=>sum+r.rating,0)/ratings.length).toFixed(1) : '—';
  const watched = movies.filter(m=>m.status==='watched');
  const top = watched.map(m=>{
    const scores = ratings.filter(r=>r.movie_id===m.id);
    return {title:m.title, score:scores.reduce((sum,r)=>sum+r.rating,0)/(scores.length||1)};
  }).sort((a,b)=>b.score-a.score)[0];
  return <>
    <div className="cozy-options" role="group" aria-label="Статистика">
      <button aria-pressed={!annualView} onClick={()=>setAnnualView(false)}>Обзор</button>
      <button aria-pressed={annualView} onClick={()=>setAnnualView(true)}>Итоги года</button>
    </div>
    {!annualView ? <>
      <section className="cinema-summary">
        <p>Фильмов вдвоём</p>
        <div className="mt-2 flex flex-wrap items-baseline gap-x-4">
          <strong className="font-display text-5xl">{all.total}</strong>
          <span>{all.days.size} {all.days.size%10===1 && all.days.size%100!==11?'день':all.days.size%10>=2 && all.days.size%10<=4 && (all.days.size%100<12 || all.days.size%100>14)?'дня':'дней'} с кино</span>
        </div>
        {!!all.known && <p className="mt-3 text-sm">{time(all.minutes)} {all.known<all.total && ' · учтено '+all.known+' из '+all.total}</p>}
        {all.best && <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/25 pt-4">
          <div className="min-w-0"><p className="text-xs">Ваш фаворит</p><b className="break-words">{all.best.title}</b></div>
          <b className="shrink-0 text-amber-200">★ {all.best.score.toFixed(1)}</b>
        </div>}
      </section>
      <Card>
        <h2 className="font-display text-lg font-bold">Удачные рекомендации</h2>
        <p className="mt-1 text-sm text-cocoa-light">Сколько раз вы оба поставили {threshold} или выше</p>
        {all.profiles.map(p=><div key={p.member.id} className="mt-4">
          <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
            <b className="truncate">{p.member.name}</b>
            <span className="shrink-0">{p.rated ? p.hits+' из '+p.rated+' · '+Math.round(100*p.hits/p.rated)+'%' : 'Нет общих оценок'}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-blush/70">
            <div className="h-full rounded-full bg-gradient-to-r from-accent to-gold" style={{width:100*p.hits/(p.rated||1)+'%'}}/>
          </div>
          {!!p.favorites.length && <p className="mt-1.5 text-xs text-cocoa-light">Любимые жанры · {p.favorites.map(g=>g.split(' · ')[0]).join(', ')}</p>}
        </div>)}
      </Card>
      <Card>
        <h2 className="font-display text-lg font-bold">Коллекция</h2>
        <dl className="metric-list">
          <div><dt>Всего добавили</dt><dd>{movies.length}</dd></div>
          {members.map(m=><div key={m.id}><dt>{m.name}</dt><dd>{movies.filter(f=>f.added_by===m.id).length}</dd></div>)}
          <div><dt>Все просмотренные</dt><dd>{watched.length}</dd></div>
          <div><dt>Средняя оценка</dt><dd>{average}</dd></div>
          {!!top?.score && top.title!==all.best?.title && <div><dt>Лучшая оценка</dt><dd>{top.title} · {top.score.toFixed(1)}</dd></div>}
          <div><dt>Пропустили в автомате</dt><dd>{movies.reduce((sum,m)=>sum+m.skipped_count,0)}</dd></div>
        </dl>
      </Card>
    </> : <>
      <div className="flex items-center justify-between">
        <h2 className="font-display text-xl font-bold">Наш год в кино</h2>
        <select className="rounded-full bg-blush px-4 py-2 font-bold" aria-label="Год" value={year}
          onChange={e=>{setYear(+e.target.value);setSlide(0);setSelected('');}}>
          {years.map(y=><option key={y}>{y}</option>)}
        </select>
      </div>
      <section className="year-reel" style={{backgroundPosition:currentSlide*25+'% 50%'}}>
        <div className="flex gap-1">{stories.map((_,i)=><button aria-label={'Итог '+(i+1)} aria-pressed={currentSlide===i} key={i} onClick={()=>setSlide(i)} className="flex-1 py-3"><span className={'block h-1 rounded-full '+(i<=currentSlide?'bg-white':'bg-white/30')}/></button>)}</div>
        <div className="my-auto py-5" key={currentSlide} aria-live="polite">
          <p className="text-sm font-bold uppercase tracking-widest">{story[0]}</p>
          <h3 className="my-3 break-words font-display text-4xl font-extrabold">{story[1]}</h3>
          <p>{story[2]}</p>
        </div>
        {stories.length>1 && <div className="flex justify-between font-bold">
          <button disabled={!currentSlide} className="p-2 disabled:opacity-40" onClick={()=>setSlide(currentSlide-1)}>← Назад</button>
          <button className="p-2" onClick={()=>setSlide((currentSlide+1)%stories.length)}>{currentSlide===stories.length-1?'Сначала':'Дальше →'}</button>
        </div>}
      </section>
      <Card className="min-w-0">
        <h3 className="font-display text-lg font-bold">Календарь просмотров</h3>
        <div className="my-3 overflow-x-auto">
          <div className="grid min-w-[740px] gap-[3px]" style={{gridAutoColumns:'1fr',gridTemplateRows:'auto repeat(7,1fr)'}}>
            {cells.map((day,i)=>{
              const titles=annual.days.get(day)??[];
              const label=day.split('-').reverse().join('.')+' · '+(titles.join(', ')||'Нет просмотров');
              const gridColumn=Math.floor((offset+i)/7)+1;
              return <button key={day} disabled={!titles.length} aria-label={label} title={label} onClick={()=>setSelected(label)}
                className="aspect-square rounded-[3px] focus:ring" style={{gridRow:(offset+i)%7+2,gridColumn,background:['rgb(var(--c-blush) / .55)','#ffc877','#e37a42','#a33728'][Math.min(3,titles.length)]}}/>;
            })}
            {['Янв','Фев','Мар','Апр','Май','Июн','Июл','Авг','Сен','Окт','Ноя','Дек'].map((m,i)=>
              <span className="w-0 text-xs" key={m} style={{gridRow:1,gridColumn:Math.floor((offset+cells.indexOf(dayKey(new Date(year,i,1))))/7)+1}}>{m}</span>)}
          </div>
        </div>
        <p role="status" className="text-sm text-cocoa-light">{selected||(annual.total?'Нажмите на отмеченный день, чтобы увидеть фильмы.':'В этом году пока нет совместных просмотров.')}</p>
      </Card>
    </>}
  </>;
}
