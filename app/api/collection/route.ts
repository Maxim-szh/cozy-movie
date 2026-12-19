import {z} from 'zod';
import {join} from 'node:path';
import {getDb,newId} from '@/lib/db';
import {notify} from '@/lib/live';
import {backup} from '@/lib/backups';

export const dynamic='force-dynamic';
const id=z.string().regex(/^[a-zA-Z0-9_-]{1,128}$/);
const date=z.string().regex(/^\d{4}-\d\d-\d\d[ T]\d\d:\d\d:\d\d(?:\.\d+)?Z?$/).refine(v=>Number.isFinite(Date.parse(v.replace(' ','T'))));
const slot=z.number().int().min(1).max(2);
const schema=z.object({
  version:z.literal(1),
  movies:z.array(z.object({
    id, owner:slot, title:z.string().trim().min(1).max(200),
    kp_id:z.number().int().safe().nullable(),release_year:z.number().int().nullable(),
    poster_url:z.string().max(500).nullable(),kp_rating:z.number().min(0).max(10).nullable(),
    source:z.enum(['manual','kinopoisk']),status:z.enum(['active','watched','watching','archived','rejected']),
    skipped_count:z.number().int().nonnegative(),created_at:date,updated_at:date,
    watched_at:date.nullable(),archived_at:date.nullable(),minutes:z.number().int().positive().max(1440).nullable(),
    genres:z.string().max(300).nullable(),together:z.union([z.literal(1),z.literal(0),z.null()])
  })).max(20000),
  ratings:z.array(z.object({movie_id:id,owner:slot,rating:z.number().int().min(1).max(10),
    note:z.string().max(500).nullable(),created_at:date,updated_at:date})).max(40000)
});

export function GET(){
  const db=getDb();
  const movies=db.prepare('SELECT m.*, u.turn_order AS owner FROM movies m JOIN members u ON m.added_by=u.id').all();
  const ratings=db.prepare('SELECT r.*, u.turn_order AS owner FROM movie_ratings r JOIN members u ON r.member_id=u.id').all();
  return Response.json({version:1,movies,ratings},{headers:{'Cache-Control':'no-store','Content-Disposition':'attachment; filename="cozy-movie.json"'}});
}

export async function POST(request:Request){
  if(!request.headers.get('content-type')?.startsWith('application/json')) return new Response(null,{status:415});
  const max=16*1024*1024;
  if(Number(request.headers.get('content-length'))>max) return new Response(null,{status:413});
  const reader=request.body?.getReader();
  if(!reader) return new Response(null,{status:400});
  const decoder=new TextDecoder();
  let body='', bytes=0;
  while(true){
    const chunk=await reader.read();
    if(chunk.done) break;
    bytes+=chunk.value.byteLength;
    if(bytes>max){await reader.cancel();return new Response(null,{status:413});}
    body+=decoder.decode(chunk.value,{stream:true});
  }
  let json:unknown;
  try {json=JSON.parse(body+decoder.decode());}
  catch {return new Response(null,{status:400});}
  const parsed=schema.safeParse(json);
  if(!parsed.success) return new Response(null,{status:400});
  const {movies,ratings}=parsed.data;
  const ids=new Set(movies.map(m=>m.id));
  if(ids.size!==movies.length || ratings.some(r=>!ids.has(r.movie_id))) return new Response(null,{status:400});
  const db=getDb();
  const members=db.prepare('SELECT id FROM members ORDER BY turn_order').all() as {id:string}[];
  if(members.length!==2) return new Response(null,{status:409});
  try {
    backup(db,join(process.cwd(),'data','backups'),true);
    const count=db.transaction(()=>{
      const mapped=new Map<string,string>();
      const existing=db.prepare(`SELECT 1 FROM movies WHERE id=? OR (added_by=? AND
        ((kp_id=? AND status='active' AND ?='active') OR (title=? AND release_year IS ? AND created_at=? AND status=?)))`);
      const insert=db.prepare(`INSERT INTO movies (id,added_by,title,kp_id,release_year,poster_url,kp_rating,source,status,
        skipped_count,created_at,updated_at,watched_at,archived_at,minutes,genres,together)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
      for(const m of movies){
        const owner=members[m.owner-1]!.id;
        if(existing.get(m.id,owner,m.kp_id,m.status,m.title,m.release_year,m.created_at,m.status)) continue;
        const key=m.id;
        mapped.set(m.id,key);
        insert.run(key,owner,m.title,m.kp_id,m.release_year,m.poster_url,m.kp_rating,m.source,m.status,
          m.skipped_count,m.created_at,m.updated_at,m.watched_at,m.archived_at,m.minutes,m.genres,m.together);
      }
      const rate=db.prepare('INSERT INTO movie_ratings (id,movie_id,member_id,rating,note,created_at,updated_at) VALUES (?,?,?,?,?,?,?)');
      for(const r of ratings){
        const movie=mapped.get(r.movie_id);
        if(movie) rate.run(newId(),movie,members[r.owner-1]!.id,r.rating,r.note,r.created_at,r.updated_at);
      }
      return mapped.size;
    })();
    if(count) notify();
    return Response.json({count,skipped:movies.length-count});
  }catch{return new Response(null,{status:422});}
}
