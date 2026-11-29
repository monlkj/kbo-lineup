import entries from '../data/dream-lineups.json' with {type:'json'};
import {ratings,overall,BAT_POS} from './manager-engine.js';
import {deckFranchise} from './legend-registry.js';
export const DREAM_LINEUPS=entries.teams;
export const OPPONENT_MODES={LEGEND:'VS 레전드',ACTIVE:'VS 현역 · 준비 중'};
const aliases={찰리쉬렉:'찰리',한유섬:'한동민',오주원:'오주원',히메네즈:'히메네스',김태혁:'김상수'};
const key=n=>{const compact=n.replace(/\s/g,'');return (aliases[compact]||compact).replace(/\s/g,'');};
export function resolveDreamPlayer(name,team,catalog){
 const pool=catalog.filter(c=>key(c.name)===key(name)&&deckFranchise(c.team)===team);
 if(!pool.length)throw Error(`${team} ${name}의 확인된 시즌 자료가 없습니다.`);
 return [...pool].sort((a,b)=>overall(b)-overall(a)||b.year-a.year)[0];
}
export function dreamRoster(team,catalog){const entry=DREAM_LINEUPS[team];if(!entry)throw Error('드림팀 구단을 확인해주세요.');
 const card=(name,role,index)=>{const c=resolveDreamPlayer(name,team,catalog);return {...c,name,recordName:c.name,uniqueId:`DREAM-${team}-${role}-${index}-${c.id}`,grade:'LEGEND',dreamCard:true,upgrade:0,level:1,skills:[],...(role==='BAT'?{pos:entry.batters[index].position,positions:[entry.batters[index].position],dreamPosition:true}:{}),dreamName:name};};
 return {batters:entry.batters.map((p,i)=>card(p.name,'BAT',i)),starters:entry.starters.map((n,i)=>card(n,'SP',i)),relief:entry.relief.map((n,i)=>card(n,'RP',i)),bench:entry.bench.map((n,i)=>card(n,'BENCH',i))};
}
export function buildDreamTeam(team,catalog,day=0){const r=dreamRoster(team,catalog);return {name:team,opponentMode:'LEGEND',batters:r.batters,starter:r.starters[day%5],rotation:r.starters,relief:r.relief,bench:r.bench,fieldPositions:Object.fromEntries(r.batters.filter(c=>c.pos!=='DH').map(c=>[c.pos,c.uniqueId])),bonus:0};}
export function validateDreamLineups(catalog){for(const team of Object.keys(DREAM_LINEUPS)){const r=dreamRoster(team,catalog);if(r.batters.length!==9||r.starters.length!==5||r.relief.length!==6||r.bench.length!==5)throw Error(team+' 엔트리 수 오류');if(new Set(r.batters.map(c=>c.pos)).size!==9||BAT_POS.some(p=>!r.batters.some(c=>c.pos===p)))throw Error(team+' 수비 위치 오류');if(new Set([...r.batters,...r.starters,...r.relief,...r.bench].map(c=>c.playerId)).size!==25)throw Error(team+' 중복 선수');}return true;}
