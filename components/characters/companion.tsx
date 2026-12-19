'use client';
import {useEffect,useState} from 'react';
import {Avatar as Mascot} from './avatar';
import type {AvatarKey} from '@/types/domain';

export function Companion({avatarKey,party=false,score=0}:{avatarKey:AvatarKey;party?:boolean;score?:number}){
  const [sleep,setSleep]=useState(false);
  const [holiday,setHoliday]=useState('');
  useEffect(()=>{
    const d=new Date();
    const md=(d.getMonth()+1)*100+d.getDate();
    setHoliday(md>=1224||md<=108?'🎅':md===214?'💗':md===1031?'🎃':md===308?'🌷':'');
    let timer:number;
    function wake(){
      setSleep(false);
      clearTimeout(timer);
      timer=window.setTimeout(()=>setSleep(true),60000);
    }
    const events=['pointerdown','keydown','wheel','touchstart','focus'];
    events.forEach(e=>window.addEventListener(e,wake,{passive:true}));
    wake();
    return ()=>{clearTimeout(timer);events.forEach(e=>window.removeEventListener(e,wake));};
  },[]);
  const asleep=sleep&&!party;
  const excited=party||score>=8;
  return <span className="companion relative inline-flex h-12 w-12 shrink-0" data-mood={asleep?'sleep':excited?'party':score&&score<5?'low':'idle'}>
    <Mascot avatarKey={avatarKey} className="h-full w-full" mood={asleep?'sleepy':excited?'excited':'happy'}/>
    <span aria-hidden className="absolute -right-1 top-0 text-sm">{asleep?'💤':score?score>=8?'💛':score>=5?'✨':'💭':holiday}</span>
  </span>;
}
