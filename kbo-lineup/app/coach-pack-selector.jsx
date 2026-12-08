'use client';

import {useState} from 'react';
import {coachPackPool, SELECT_COACH_PACKS} from './coaching.js';

const teams = [...new Set(coachPackPool().map(coach=>coach.team))].sort();

export default function CoachPackSelector({selection,onCancel,onOpen}){
 const pack=SELECT_COACH_PACKS[selection.packId];
 const [team,setTeam]=useState('');
 const [year,setYear]=useState('');
 const years=pack.year?[...new Set(coachPackPool(team).map(coach=>coach.year))].sort((a,b)=>b-a):[];
 const ready=(!pack.team||team)&&(!pack.year||year);

 return <div className="manager-overlay year-pack-overlay">
  <section className="manager-dialog year-pack-dialog" role="dialog" aria-modal="true" aria-label={pack.name}>
   <h2>{pack.name} · {selection.count}개</h2>
   <p>선택한 조건의 코치를 스페셜~플래티넘 등급으로 영입합니다.</p>
   {pack.team&&<label>구단<select value={team} onChange={e=>{setTeam(e.target.value);setYear('');}}>
    <option value="">구단을 선택하세요</option>
    {teams.map(name=><option key={name}>{name}</option>)}
   </select></label>}
   {pack.year&&<label>연도<select disabled={pack.team&&!team} value={year} onChange={e=>setYear(e.target.value)}>
    <option value="">연도를 선택하세요</option>
    {years.map(value=><option key={value} value={value}>{value}년</option>)}
   </select></label>}
   <div><button autoFocus onClick={onCancel}>취소</button>
    <button className="com2us-button" disabled={!ready} onClick={()=>onOpen({team,year})}>선택 조건으로 개봉</button>
   </div>
  </section>
 </div>;
}
