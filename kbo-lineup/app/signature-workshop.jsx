'use client';
import {useState} from 'react';
import PlayerCard from './player-card';
import PlayerFilters from './player-filters.jsx';
import {EMPTY_FILTERS,filterPlayers} from './player-filters.js';
import {ratings} from './manager-engine.js';
import {cardLevel} from './growth-rules.js';
import {signatureRequirements,matchesSignature,signatureCategory,awakenSignature,signatureLegendRegistration,STAT_NAMES} from './classic-progression.js';
import {protectedIds} from './club-rules.js';
export default function SignatureWorkshop({state,onCommit,onResult,showToast}){
 const [id,setId]=useState(''),[stat,setStat]=useState('power'),[materials,setMaterials]=useState([]),[slot,setSlot]=useState(null),[filters,setFilters]=useState({...EMPTY_FILTERS}),[confirm,setConfirm]=useState(false);const c=state.players.find(c=>c.uniqueId===id),slots=c?signatureRequirements(c,null,stat):[],active=slots[slot],locked=protectedIds(state.lineup,state.manager),count=t=>state.inventory.filter(i=>i.packId===t).length;
 const select=p=>{setId(p.uniqueId);setStat(p.pos==='P'?'stuff':'power');setMaterials(Array(signatureRequirements(p).length).fill(null));openSlot(0);};
 const openSlot=index=>{setSlot(index);setFilters({...EMPTY_FILTERS});};
 const blockedReason=p=>{
  if(p.uniqueId===id)return '각성 대상 카드';
  if(p.locked||p.isLocked||state.manager.lockedPlayerIds?.includes(p.uniqueId))return '카드 잠금';
  const registration=signatureLegendRegistration(state.manager,p.uniqueId);
  if(registration)return `${registration.target?.name||'레전드'} 영입 재료 등록`;
  if(locked.has(p.uniqueId))return '라인업 편성 또는 경기 진행 중';
  if(materials.includes(p.uniqueId))return '다른 재료 칸에 선택됨';
  if(['LEGEND','SIGNATURE'].includes(p.grade))return '이 등급은 재료로 사용할 수 없음';
  return '';
 };
 const list=active?state.players.filter(p=>matchesSignature(p,active)&&!blockedReason(p)):state.players.filter(p=>p.grade==='PLATINUM'&&!signatureLegendRegistration(state.manager,p.uniqueId));
 const registeredTargets=active?[]:state.players.flatMap(p=>{
  if(p.grade!=='PLATINUM')return [];
  const book=signatureLegendRegistration(state.manager,p.uniqueId);
  return book?[{card:p,target:book.target?.name||'레전드'}]:[];
 });
 const visible=filterPlayers(list,filters);
 const hiddenCounts=new Map();
 if(active){
  for(const player of filterPlayers(state.players,filters)){
   const value=active.kind==='STAT'?ratings(player)[active.stat]:null;
   const reason=blockedReason(player)||
    (active.kind==='STAT'&&value==null?'선택한 능력치가 없는 포지션':
     active.kind==='STAT'&&value<active.threshold?`${STAT_NAMES[active.stat]} ${active.threshold} 미만`:
     !matchesSignature(player,active)?'카드 유형 또는 수상 조건 불일치':'');
   if(reason)hiddenCounts.set(reason,(hiddenCounts.get(reason)||0)+1);
  }
 }
 const execute=()=>{try{const r=awakenSignature(state,id,materials,{stat});onCommit(r.state);onResult(r.card);setId('');setMaterials([]);showToast('시그니처 각성 완료!');}catch(e){showToast(e.message);}setConfirm(false);};
 return <section className="progression-workshop"><h1>시그니처 스카우트 · 각성</h1><p className="workshop-note">대상 카드가 MVP·골글이면 95 이상 재료 5장, 일반·국대·올스타이면 95 이상 재료 10장＋별도 MVP·골글 1장입니다. 추가 수상 카드는 능력치 조건이 없습니다. 계약서 1장과 100,000 P가 필요합니다.</p><div className="workshop-split"><section className="workshop-panel">{c?<><PlayerCard card={c}/><h2>{c.name} · {signatureCategory(c)} · Lv.{cardLevel(c)}</h2><label>재료의 지정 능력치 <select aria-label="시그니처 지정 능력치" value={stat} onChange={e=>{setStat(e.target.value);setMaterials(Array(slots.length).fill(null));openSlot(0);}}>{Object.keys(ratings(c)).map(k=><option key={k} value={k}>{STAT_NAMES[k]} 95 이상</option>)}</select></label><p>기본 능력치＋강화만 계산 · 스킬·덱 제외 · OVR 조건 아님</p><div className="recipe-slots">{slots.map((s,i)=><button key={i} className={slot===i?'active':''} onClick={()=>openSlot(i)}><b>{i+1}. {s.kind==='SIG_AWARD'?'추가 MVP / 골든글러브 (능력치 무관)':`${STAT_NAMES[s.stat]} 95 이상`}</b><span>{materials[i]?(materials[i].startsWith('item:')?'만능 재료':state.players.find(p=>p.uniqueId===materials[i])?.name):'재료 선택'}</span></button>)}</div><p>계약서 {count('signature_contract')}장 · 등록 {materials.filter(Boolean).length}/{slots.length}</p><button className="com2us-button" disabled={materials.length!==slots.length||materials.some(v=>!v)||!count('signature_contract')} onClick={()=>setConfirm(true)}>시그니처 각성</button></>:<p>플래티넘 대상 카드를 선택하세요. 레벨 제한은 없습니다.</p>}</section><section className="workshop-panel"><h2>{active?'재료 선택':'대상 선택'}</h2>{active&&<><button onClick={()=>openSlot(null)}>대상 선택으로</button><button onClick={()=>setMaterials(v=>v.map((x,i)=>i===slot?null:x))}>이 칸 비우기</button><button disabled={active.kind==='SIG_AWARD'||materials.filter(v=>v==='item:signature_wild_material').length>=Math.min(2,count('signature_wild_material'))} onClick={()=>setMaterials(v=>v.map((x,i)=>i===slot?'item:signature_wild_material':x))}>만능 재료 (최대 2칸)</button></>}<PlayerFilters value={filters} onChange={setFilters} teams={[...new Set(list.map(c=>c.team))]}/>{active&&hiddenCounts.size>0&&<p role="status">선택 가능 {visible.length}장 · 제외 사유 {Array.from(hiddenCounts,([reason,count])=>`${reason} ${count}장`).join(" / ")}</p>}<div className="workshop-cards">{visible.map(p=>{const reason=active?blockedReason(p):'';return <div key={p.uniqueId}><PlayerCard card={p} selected={active&&materials[slot]===p.uniqueId} onClick={reason?undefined:()=>active?setMaterials(v=>v.map((x,i)=>i===slot?p.uniqueId:x)):select(p)}/>{active?.kind==='STAT'&&<small>{STAT_NAMES[active.stat]} {ratings(p)[active.stat]}</small>}{reason&&<p>{reason}</p>}</div>;})}{visible.length===0&&<p>{hiddenCounts.size?'검색된 카드는 위 사유로 재료에서 제외됐습니다.':list.length?'필터에 맞는 카드가 없습니다. 필터를 초기화해 보세요.':active?.kind==='STAT'?`${STAT_NAMES[active.stat]} 95 이상인 재료 유형의 보유 카드가 없습니다.`:active?'보유 MVP·골든글러브 재료 카드가 없습니다.':'각성 대상으로 선택할 수 있는 플래티넘 카드가 없습니다.'}</p>}</div>{registeredTargets.length>0&&<details><summary>레전드 영입에 등록된 카드 {registeredTargets.length}장</summary><p>카드 잠금과 별도로 영입 재료 등록이 적용됩니다. 카드의 L 표시만으로는 등록되지 않습니다.</p>{registeredTargets.map(({card,target})=><p key={card.uniqueId}>{card.name} · {card.year}년 · {card.team} → {target} 영입 재료</p>)}</details>}</section></div>{confirm&&<div className="manager-overlay"><section className="manager-dialog" role="dialog" aria-modal="true" aria-label="시그니처 각성 확인"><h2>각성 확인</h2><p>선택한 재료 {slots.length}개, 계약서 1장, 100,000 P가 소모됩니다. 대상의 성장과 편성은 유지됩니다.</p><button autoFocus onClick={()=>setConfirm(false)}>취소</button><button className="com2us-button" onClick={execute}>각성 실행</button></section></div>}</section>;
}
