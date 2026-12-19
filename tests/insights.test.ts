import {describe,it,expect} from 'vitest';
import {paired,summarize} from '../lib/insights';
import {runtime} from '../lib/kinopoisk';
import type {Member,Movie,MovieRating} from '../types/domain';

describe('Shared screenings',()=>{
  const members=[{id:'a'},{id:'b'}] as Member[];
  const movie={id:'film',added_by:'a',kp_id:22,status:'watched',minutes:100,genres:'Драма, драма',watched_at:'2026-03-01 15:00:00'} as Movie;
  const ratings=[{movie_id:'film',member_id:'a',rating:9},{movie_id:'film',member_id:'b',rating:8}] as MovieRating[];
  it('includes legacy views, excludes solo and duplicate entries',()=>{
    const entries=paired([movie,{...movie,id:'2'},{...movie,id:'3',kp_id:null,together:0},{...movie,id:'4',kp_id:null,minutes:null}]);
    const stats=summarize(entries,members,ratings,8);
    expect(stats).toMatchObject({total:2,known:1,minutes:100});
    expect(stats.profiles[0]).toMatchObject({hits:1,rated:1,favorites:['драма · 1']});
    expect(stats.days.size).toBe(1);
  });
  it('requires both scores and applies the favorites threshold independently',()=>{
    expect(summarize(paired([movie]),members,ratings,9).profiles[0]?.hits).toBe(0);
    expect(summarize(paired([movie]),members,ratings.slice(0,1),8).profiles[0]?.rated).toBe(0);
  });
  it('parses hours or minutes without inventing unknown runtimes',()=>{
    expect([runtime('1:47'),runtime(90),runtime('01:75'),runtime(''),runtime(null)]).toEqual([107,90,null,null,null]);
  });
});
