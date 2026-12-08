import materials from '../data/scout-materials.json' with {type:'json'};
import history from '../data/coach-history.json' with {type:'json'};
export const COACH_CATALOG=[...materials.coaches.map(c=>({...c,...history.legacyMetadata?.[c.id]})),...history.coaches,...Object.entries(history.legacyAliases||{}).flatMap(([id,target])=>{const c=history.coaches.find(c=>c.id===target);return c?[{...c,id,aliasOf:target}]:[]})];
export const COACH_HISTORY=history;
const coachName=name=>{const compact=name.replace(/\s/g,'');return {래리서튼:'서튼',트레이힐만:'힐만',카를로스수베로:'수베로',맷윌리엄스:'윌리엄스',김응룡:'김응용'}[compact]||compact;};
const coachTeam=team=>({해태:'KIA',OB:'두산',MBC:'LG',SK:'SSG',빙그레:'한화',넥센:'키움'}[team]||team);
export function coachBirthYear(record){if(record?.age)return record.year-record.age;if(!record)return null;const peers=history.coaches.filter(c=>coachName(c.name)===coachName(record.name)&&c.year===record.year&&coachTeam(c.team)===coachTeam(record.team)&&c.age),years=[...new Set(peers.map(c=>c.year-c.age))];return years.length===1?years[0]:null;}
export function sameCoach(a,b){if(!a||!b||coachName(a.name)!==coachName(b.name))return false;const ay=coachBirthYear(a),by=coachBirthYear(b);return ay===null||by===null||Math.abs(ay-by)<=1;}
export function coachPortrait(record){const name=typeof record==='string'?record:record?.name;if(!name)return null;const candidates=Object.entries(history.portraits).filter(([id])=>coachName(id.split('|')[0])===coachName(name)),birth=typeof record==='object'?coachBirthYear(record):null;if(birth!==null)return (candidates.find(([id])=>Number(id.split('|')[1])===birth)||candidates.find(([id])=>Math.abs(Number(id.split('|')[1])-birth)<=1))?.[1]||null;const years=candidates.map(([id])=>Number(id.split('|')[1]));return candidates.length&&Math.max(...years)-Math.min(...years)<=1?candidates[0][1]:null;}

export const COACH_SLOTS={M:'감독',HD:'수석 코치',HC:'타격 코치',PC:'투수 코치',DC:'주수 코치',BC:'불펜 코치'};
export function coachFits(coach,slot){const role=coach?.role||'';return ({M:/감독/,HD:/수석/,HC:/타격/,PC:/투수|불펜/,DC:/주루|작전|수비|외야/,BC:/불펜|배터리/}[slot])?.test(role)||false;}
// Reads legacy items for compatibility; writes always use the separate coach collection.
export function ownedCoaches(state){const map=new Map();for(const c of [...(state.manager?.coachCards||[]),...(state.inventory||[]).filter(i=>i.packId==='coach_material')])if(!map.has(c.id))map.set(c.id,c);return [...map.values()];}
export function migrateCoachStorage(state){const coachCards=ownedCoaches(state),manager=state.manager||{},old=manager.coaches||{},coaches=Object.fromEntries(Object.keys(COACH_SLOTS).map(slot=>[slot,old[slot]||null]));const hd=coachCards.find(i=>i.id===coaches.HD),record=COACH_CATALOG.find(c=>c.id===hd?.coachId);if(coaches.HD&&!coachFits(record,'HD')&&coachFits(record,'M')&&!coaches.M){coaches.M=coaches.HD;coaches.HD=null;}for(const slot of Object.keys(COACH_SLOTS)){const item=coachCards.find(i=>i.id===coaches[slot]),c=COACH_CATALOG.find(c=>c.id===item?.coachId);if(coaches[slot]&&!coachFits(c,slot))coaches[slot]=null;}return {...state,inventory:(state.inventory||[]).filter(i=>i.packId!=='coach_material'),manager:{...manager,coaches,coachCards}};}
export const coachAssigned=(manager,id)=>Object.values(manager?.coaches||{}).some(v=>v===id);
export const coachPledged=(manager,id)=>[...(manager?.legendScout?.pledges||[]),...Object.values(manager?.scouting?.books||{}).flatMap(b=>b.pledges||[])].includes('coach:'+id);
export function assignCoach(state,slot,id){
 if(state.manager.pendingSkillChange||state.manager.pendingCombination)throw Error('진행 중인 결과 선택을 먼저 완료해주세요.');
 if(!COACH_SLOTS[slot])throw Error('코치 보직을 확인해주세요.');
 if(!id)return migrateCoachStorage({...state,manager:{...state.manager,coaches:{...state.manager.coaches,[slot]:null}}});
 const cards=ownedCoaches(state),item=cards.find(i=>i.id===id),coach=COACH_CATALOG.find(c=>c.id===item?.coachId);
 if(!coach||!coachFits(coach,slot))throw Error('실제 보직이 맞는 보유 코치를 선택해주세요.');
 if(coachPledged(state.manager,id))throw Error('레전드 재료로 등록된 코치입니다. 등록한 재료는 회수할 수 없습니다.');
 for(const [position,uid] of Object.entries(state.manager.coaches||{})){if(position===slot||!uid)continue;const other=cards.find(i=>i.id===uid);if(uid===id||other?.coachId===item.coachId||sameCoach(COACH_CATALOG.find(c=>c.id===other?.coachId),coach))throw Error('동일 코치는 한 보직에만 편성할 수 있습니다.');}
 return migrateCoachStorage({...state,manager:{...state.manager,coaches:{...state.manager.coaches,[slot]:id}}});
}
export const SELECT_COACH_PACKS = {
 coach_team_pack: {name:'구단선택 코치팩', stars:200, team:true},
 coach_year_pack: {name:'연도선택 코치팩', stars:200, year:true},
 coach_team_year_pack: {name:'구단·연도선택 코치팩', stars:500, team:true, year:true},
};

export function coachPackPool(team='', year=''){
 return COACH_CATALOG.filter(c=>!c.aliasOf&&
  (!team||c.team===team)&&(!year||String(c.year)===String(year))&&
  Object.keys(COACH_SLOTS).some(slot=>coachFits(c,slot)));
}

export function openCoachPacks(state,requested,rng=Math.random,{packId="coach_pack",team="",year=""}={}){
 if(state.manager.pendingSkillChange||state.manager.pendingCombination)throw Error('진행 중인 결과 선택을 먼저 완료해주세요.');
 if(!Number.isInteger(requested)||requested<1)throw Error('개봉 수량을 확인해주세요.');
 const rules=SELECT_COACH_PACKS[packId];
 if(packId!=='coach_pack'&&(!rules||(rules.team&&!team)||(rules.year&&!year)))throw Error('팩에 맞는 구단·연도를 선택하세요.');
 const packs=state.inventory.filter(i=>i.packId===packId).slice(0,requested);if(!packs.length)throw Error('보유 코치팩이 없습니다.');
 const pool=coachPackPool(rules?.team?team:'',rules?.year?year:'');
 if(!pool.length)throw Error('선택한 조건의 코치가 없습니다.');
 const ids=new Set(packs.map(i=>i.id)),coaches=packs.map(()=>{const c=pool[Math.min(pool.length-1,Math.floor(rng()*pool.length))];return {id:crypto.randomUUID(),packId:'coach_material',coachId:c.id,grade:(()=>{const r=rng();return r<.6?'SPECIAL':r<.9?'HERO':'PLATINUM';})(),name:`${c.team} '${String(c.year).slice(-2)} ${c.name} 코치`,source:c.source};});
 const next=migrateCoachStorage(state);return {state:{...next,inventory:next.inventory.filter(i=>!ids.has(i.id)),manager:{...next.manager,coachCards:[...next.manager.coachCards,...coaches]}},coaches};
}
