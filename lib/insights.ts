import type {Member,Movie,MovieRating} from '@/types/domain';

export function dayKey(d: Date){
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
}

export function paired(movies:Movie[]){
  const seen=new Set<string>();
  return movies.filter(m=>m.status==='watched' && m.together!==0).map(movie=>{
    const stamp=movie.watched_at;
    const day=stamp ? dayKey(new Date(stamp.replace(' ','T').replace(/Z?$/,'Z'))) : '';
    return {movie,day};
  }).filter(({movie,day})=>{
    const key=movie.kp_id && day ? movie.kp_id+'@'+day : movie.id;
    if(seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function summarize(entries:ReturnType<typeof paired>,members:Member[],ratings:MovieRating[],threshold:number){
  const scores=new Map(ratings.map(r=>[r.movie_id+':'+r.member_id,r.rating]));
  const days=new Map<string,string[]>();
  let minutes=0, known=0;
  let best:{title:string;score:number}|undefined;
  const profiles=members.map(member=>({member,genres:new Map<string,number>(),rated:0,hits:0}));
  for(const {movie,day} of entries){
    if(day) days.set(day,[...(days.get(day)??[]),movie.title]);
    if(movie.minutes){minutes+=movie.minutes;known++;}
    const points=members.map(m=>scores.get(movie.id+':'+m.id)??0);
    if(points.length===2 && points.every(Boolean)){
      const owner=profiles.find(p=>p.member.id===movie.added_by);
      if(owner){owner.rated++;if(points.every(p=>p>=threshold)) owner.hits++;}
      const score=(points[0]!+points[1]!)/2;
      if(!best || score>best.score) best={title:movie.title,score};
    }
    const genres=new Set((movie.genres??'').toLowerCase().split(/[,;]/).map(g=>g.trim()).filter(Boolean));
    profiles.forEach(({genres:counts},i)=>{
      if((points[i]??0)>=threshold) for(const g of genres) counts.set(g,(counts.get(g)??0)+1);
    });
  }
  return {minutes,known,best,days,total:entries.length,profiles:profiles.map(p=>({...p,
    favorites:[...p.genres].sort((a,b)=>b[1]-a[1]).slice(0,3).map(([g,n])=>g+' · '+n)
  }))};
}
