import {BULLPEN_ROLES,normalizePitchingStaff,chooseGamePitcher} from './pitching-rules.js';
import {migrateGrowth} from './growth-rules.js';
import {deckFranchise,isNationalLegend} from './legend-registry.js';
import {battingSkillBonuses,activeSkillNames,intimidationAtBat,pitcherSkillEffects,boostedPitcherStats} from './skill-effects.js';
export const BAT_POS = ['CF','LF','RF','SS','2B','3B','1B','C','DH'];
export const TEAMS = ['KIA','삼성','LG','두산','KT','SSG','롯데','한화','NC','키움'];
export const BATTING = {contact:'정확',power:'파워',eye:'선구',speed:'주력',field:'수비'};
export const PITCHING = {control:'제구',stuff:'구위',stamina:'체력',fastball:'직구',breaking:'변화'};
export const clamp=(n,a=30,b=99)=>Math.max(a,Math.min(b,Math.round(n)));
export function ratings(card) {
 const s=card.stats||{};
 const base=card.pos==='P'?{control:clamp(91-(s.bb||0)/Math.max(1,s.ip||1)*30),stuff:clamp(45+(s.so||0)/Math.max(1,s.ip||1)*35),stamina:clamp(42+(s.ip||0)/Math.max(1,s.g||1)*8)}:{contact:clamp(35+(s.avg||0)*150),power:clamp(40+(s.hr||0)/Math.max(1,s.pa||1)*600),eye:clamp(50+Math.max(0,(s.pa||0)-(s.ab||0))/Math.max(1,s.pa||1)*160),speed:clamp(45+(s.sb||0)/Math.max(1,s.pa||1)*500),field:clamp((s.fpct||.95)*100-10)};
 if(card.pos==='P'){base.fastball=Math.round(base.stuff*.6+base.control*.4);base.breaking=Math.round(base.stuff*.6+base.stamina*.4);}
 const c=migrateGrowth(card);return Object.fromEntries(Object.entries(base).map(([k,v])=>[k,Math.round(v+(c.growth?.[k]||0)+(c.enhancement?.[k]||0)+(card.gradeBonus||0))]));
}
export const overall=c=>Math.round(Object.values(ratings(c)).reduce((a,b)=>a+b,0)/Object.keys(ratings(c)).length);
export function makeCard(c){return {...c,uniqueId:crypto.randomUUID(),growthVersion:2,level:1,limitBreaks:0,transcendBreaks:0,enhancement:{},upgrade:0,ovr:overall(c),xp:0,training:0,growth:{},condition:0,fatigue:0,skills:c.skills||[]};}
export const OUTFIELD_POSITIONS=['LF','CF','RF'];
export function eligible(c,pos){if(pos==='DH')return c.pos!=='P';const positions=c.positions?.length?c.positions:[c.pos];if(OUTFIELD_POSITIONS.includes(pos)&&positions.some(p=>OUTFIELD_POSITIONS.includes(p)||p==='OF'))return true;return positions.includes(pos);}
export function deckBonus(cards){
 const present=cards.filter(Boolean),isEra=c=>c.grade==='SIGNATURE'&&c.cardType==='ERA_SIGNATURE',era=c=>Math.floor(c.year/10)*10,legendYearCount=present.filter(c=>c.grade==='LEGEND').length;
 const nationalCount=present.filter(c=>c.cardType==='NATIONAL'||isNationalLegend(c)).length,teams={},years={},eras={};
 present.forEach(c=>{const team=deckFranchise(c.team);if(team)teams[team]=(teams[team]||0)+1;if(isEra(c))eras[era(c)]=(eras[era(c)]||0)+1;else if(c.grade!=='LEGEND'&&c.year!=null)years[c.year]=(years[c.year]||0)+1;});
 const team=Object.entries(teams).sort((a,b)=>b[1]-a[1])[0]||['없음',0],candidates=[...new Set([...Object.keys(years).map(Number),...Object.keys(eras).map(Number)])],choices=candidates.map(y=>[y,(years[y]||0)+(eras[Math.floor(y/10)*10]||0)+legendYearCount]).sort((a,b)=>b[1]-a[1]||((years[b[0]]||0)-(years[a[0]]||0))||a[0]-b[0]);
 const chosen=choices[0],year=chosen?[years[chosen[0]]?String(chosen[0]):`${Math.floor(chosen[0]/10)*10}년대`,chosen[1]]:[legendYearCount?'전체 연도':'없음',legendYearCount],eraSet=Object.entries(eras).sort((a,b)=>b[1]-a[1])[0]||['없음',0];
 const points=n=>n>=12?5:n>=9?3:n>=6?2:n>=3?1:0;
 return {team:team[0],teamCount:team[1],year:year[0],yearCount:year[1],legendYearCount,signatureEra:eraSet[0],eraCount:eraSet[1],eraBonus:points(eraSet[1]),teamBonus:points(team[1]),yearBonus:points(year[1]),nationalCount,nationalBonus:points(nationalCount),total:points(team[1])+points(year[1])+points(nationalCount)+points(eraSet[1])};
}
export function lineupError(lineup,order,staff,bench=[]){
 if(BAT_POS.some(p=>!lineup[p]))return '야수 9개 포지션을 모두 채워주세요.';
 if(order.length!==9||new Set(order).size!==9||order.some(p=>!BAT_POS.includes(p)))return '타순을 1~9번까지 구성해주세요.';
 const field=BAT_POS.map(p=>lineup[p]);
 if(field.some((c,i)=>!eligible(c,BAT_POS[i])))return '선수의 확인된 포지션에 맞게 배치해주세요.';
 if(staff.starters.length!==5||staff.relief.length!==6||Array.from({length:5},(_,i)=>staff.starters[i]).some(c=>!c)||Array.from({length:6},(_,i)=>staff.relief[i]).some(c=>!c))return '선발 5명·필승조 2명·추격조 2명·롱릴리프 1명·마무리 1명을 등록해주세요.';
 if(bench.length>5||bench.filter(Boolean).some(c=>c.pos==='P'))return '후보 타자는 최대 5명이며 타자만 편성할 수 있습니다.';
 const all=[...field,...staff.starters,...staff.relief,...bench.filter(Boolean)];
 if(new Set(all.map(c=>String(c.playerId))).size!==all.length)return '동일 선수는 연도가 달라도 한 명만 출전할 수 있습니다.';
 if([...staff.starters,...staff.relief].some(c=>c.pos!=='P'))return '투수 보직에는 투수만 등록해주세요.';
 return '';
}
export function schedule(){
 let rotation=[...TEAMS];const rounds=[];
 for(let r=0;r<9;r++){rounds.push(Array.from({length:5},(_,i)=>[rotation[i],rotation[9-i]]));rotation=[rotation[0],rotation[9],...rotation.slice(1,9)];}
 return Array.from({length:144},(_,d)=>rounds[d%9].map(([a,b],i)=>(Math.floor(d/9)+i)%2?[b,a]:[a,b]));
}
export function newSeason(year=2026){return {year,day:0,standings:Object.fromEntries(TEAMS.map(t=>[t,{w:0,l:0,d:0,rf:0,ra:0}])),batters:{},pitchers:{},history:[],postseason:null,complete:false};}
export function sortedStandings(s){return Object.entries(s.standings).sort((a,b)=>b[1].w/Math.max(1,b[1].w+b[1].l)-a[1].w/Math.max(1,a[1].w+a[1].l)||b[1].w-a[1].w||(b[1].rf-b[1].ra)-(a[1].rf-a[1].ra));}
const randomInt=(n,r)=>Math.floor(r()*n);
export const TACTICS={BALANCED:{name:'균형',contact:0,power:0,speed:0,note:'능력치 보정 없음'},CONTACT:{name:'정교',contact:6,power:-4,speed:0,note:'경기 중 정확 +6 / 파워 -4'},POWER:{name:'장타',contact:-5,power:8,speed:0,note:'경기 중 파워 +8 / 정확 -5'},RUN:{name:'기동력',contact:0,power:-4,speed:10,note:'경기 중 주력 +10 / 파워 -4'}};
export function* playGameFlow(home,away,{rng=Math.random,bonusHome=0,bonusAway=0}={}){
 const totals=[0,0], innings=[[],[]], batters={},pitchers={};let cursor=[0,0],lastPlay=null;
 const teams=[away,home],bonus=[bonusAway,bonusHome],pitchUsage=[{},{}],pitchingLog=[];
 const effective=teams.map(team=>{const buffs=battingSkillBonuses(team.batters),tactic=TACTICS[team.tactic]||TACTICS.BALANCED;return team.batters.map((c,i)=>{const base=ratings(c);return Object.fromEntries(Object.entries(base).map(([k,v])=>[k,(k in tactic?Math.round(v+tactic[k]):v)+buffs[i][k]]));});});
 const statById=teams.map((team,i)=>Object.fromEntries(team.batters.map((c,j)=>[c.uniqueId,effective[i][j]])));
 function batterStat(c){return batters[c.uniqueId] ||= {name:c.name,playerId:c.playerId,ab:0,h:0,hr:0,rbi:0,bb:0,so:0,r:0,sb:0};}
 function pitcherStat(c){return pitchers[c.uniqueId] ||= {name:c.name,playerId:c.playerId,outs:0,er:0,so:0,bb:0,h:0,w:0,l:0,sv:0};}
 for(let inn=0;inn<12;inn++){
  for(let side=0;side<2;side++){
   if(side===1&&inn>=8&&totals[1]>totals[0]){innings[side].push('X');continue;}
   const offense=teams[side],defense=teams[1-side];
   const chosen=chooseGamePitcher(defense,inn,totals[1-side]-totals[side],pitchUsage[1-side],pitchers[defense.starter.uniqueId]?.er||0);let pc=chosen.pitcher;
   pitchingLog.push({team:defense.name,inning:inn+1,pitcherId:pc.uniqueId,name:pc.name,role:chosen.role});
   let ps=pitcherStat(pc);let outs=0,bases=[null,null,null],runs=0;
   const score=c=>{runs++;batterStat(c).r++;};
   let plate=0;
   while(outs<3&&plate++<100){
    const c=offense.batters[cursor[side]++%9],br=statById[side][c.uniqueId],bs=batterStat(c);
    const fielding=effective[1-side].reduce((sum,s)=>sum+s.field,0)/9;
    const previous={h:bs.h,hr:bs.hr,bb:bs.bb,so:bs.so,runs};
    let control;
    while(true){
    control=yield {lastPlay,inning:inn+1,side,offense:offense.name,defense:defense.name,batter:{uniqueId:c.uniqueId,name:c.name,photo:c.photo,stats:{...bs}},pitcher:{uniqueId:pc.uniqueId,name:pc.name,photo:pc.photo},usedPitchers:[...pitchUsage[1-side].used],outs,bases:bases.map(b=>b?.name||null),homeScore:totals[1]+(side===1?runs:0),awayScore:totals[0]+(side===0?runs:0),cursor:cursor[side]-1};
     if(control?.kind!=='SUB_PITCHER')break;
     if(control.club!==defense.name)throw Error('수비 중인 우리 팀 투수만 교체할 수 있습니다.');
     const replacement=defense.relief.find(p=>p?.uniqueId===control.pitcherId);
     if(!replacement||pitchUsage[1-side].used.has(replacement.uniqueId))throw Error('아직 등판하지 않은 불펜 투수만 선택할 수 있습니다.');
     pc=replacement;ps=pitcherStat(pc);
     Object.assign(pitchUsage[1-side],{current:pc,manual:true,role:'직접 교체 · '+BULLPEN_ROLES[defense.relief.findIndex(p=>p?.uniqueId===pc.uniqueId)]});pitchUsage[1-side].used.add(pc.uniqueId);
     pitchingLog.push({team:defense.name,inning:inn+1,pitcherId:pc.uniqueId,name:pc.name,role:pitchUsage[1-side].role});
    }

    const effects=pitcherSkillEffects(pc,ps.outs,bases.filter(Boolean).length);
    const raw=boostedPitcherStats(ratings(pc),effects);
    const breaking=raw.breaking+effects.extraBreak/.015*2;
    const pr={...raw,breaking,stuff:raw.stuff*.5+raw.fastball*.25+breaking*.25};
    const adjust=bonus[side]+(c.condition||0)*2-(pc.condition||0)*2;
    const tired=(pc.fatigue||0)*.001+Math.max(0,inn-3)*Math.max(0,100-pr.stamina)*.00015;
    const quality=Number.isFinite(control?.quality)?Math.max(0,Math.min(1,control.quality)):null;
    const manualAdjust=quality===null?0:(quality-.5)*.20*(control.kind==='BAT'?1:-1)-(control.kind==='PITCH'?((control.pitch==='BREAKING'?pr.breaking:pr.fastball)-pr.stuff)*.0008:0);
    const baseHitChance=Math.max(.13,Math.min(.43,.25+manualAdjust+(br.contact-pr.stuff+adjust)*.003+tired+(80-fielding)*.0006));
    const {hitChance:offensiveHitChance,inducedMistake}=intimidationAtBat(c,baseHitChance,rng);const hitChance=Math.max(0,offensiveHitChance-effects.hitSuppression);if(inducedMistake)bs.inducedMistakes=(bs.inducedMistakes||0)+1;
    const walkChance=Math.max(.025,Math.min(.17,.07+(br.eye-pr.control+adjust)*.0015));const roll=rng();
    if(roll<walkChance){bs.bb++;ps.bb++;if(bases[0]&&bases[1]&&bases[2]){score(bases[2]);bs.rbi++;}if(bases[0]&&bases[1])bases[2]=bases[1];if(bases[0])bases[1]=bases[0];bases[0]=c;}
    else if(roll<walkChance+hitChance){bs.ab++;bs.h++;ps.h++;let n=rng()<Math.min(.65,Math.max(.015,(br.power+adjust-35)*.0014))?4:rng()<.26?2:1;
     if(n===4){bs.hr++;for(const base of bases)if(base){score(base);bs.rbi++;}score(c);bs.rbi++;bases=[null,null,null];}
     else{for(let b=2;b>=0;b--)if(bases[b]){if(b+n>=3){score(bases[b]);bs.rbi++;}else bases[b+n]=bases[b];bases[b]=null;}bases[n-1]=c;}
    }else{bs.ab++;outs++;ps.outs++;if(rng()<Math.min(.85,Math.max(.1,.22+(pr.stuff-br.eye)*.003))){bs.so++;ps.so++;}else if(outs<3&&bases[2]&&rng()<.22){score(bases[2]);bs.rbi++;bases[2]=null;}}
    if(bases[0]&&!bases[1]&&rng()<Math.min(.65,Math.max(0,(statById[side][bases[0].uniqueId].speed-30)*.001))){batterStat(bases[0]).sb++;bases[1]=bases[0];bases[0]=null;}
    ps.er+=runs-previous.runs;
    lastPlay={name:c.name,text:bs.hr>previous.hr?'홈런!':bs.h>previous.h?'안타!':bs.bb>previous.bb?'볼넷':bs.so>previous.so?'삼진':'아웃',runs:runs-previous.runs};
    if(side===1&&inn>=8&&totals[1]+runs>totals[0])break;
   }
   totals[side]+=runs;innings[side].push(runs);
  }
  if(inn>=8&&totals[0]!==totals[1])break;
 }
 if(totals[0]!==totals[1]){const winner=totals[0]>totals[1]?0:1,loser=1-winner;pitcherStat(teams[winner].starter).w++;pitcherStat(teams[loser].starter).l++;if(Math.abs(totals[0]-totals[1])<=3){const closer=normalizePitchingStaff({relief:teams[winner].relief}).relief[5];if(closer&&pitchUsage[winner].current?.uniqueId===closer.uniqueId&&pitchers[closer.uniqueId]?.outs)pitcherStat(closer).sv++;}}
 return {home:home.name,away:away.name,homeScore:totals[1],awayScore:totals[0],innings,batters,pitchers,pitchingLog,tactics:{[home.name]:home.tactic||'BALANCED',[away.name]:away.tactic||'BALANCED'},skillEffects:{[home.name]:activeSkillNames(home.batters),[away.name]:activeSkillNames(away.batters)}};
}
export function playGame(home,away,options={}){const flow=playGameFlow(home,away,options);let step=flow.next();while(!step.done)step=flow.next();return step.value;}
const teamCache=new WeakMap();
export function buildTeam(name,catalog,day=0){
 let cached=teamCache.get(catalog);
 if(!cached){cached={};teamCache.set(catalog,cached);}
 if(cached[name]){const x=cached[name];return {name,batters:x.selected,fieldPositions:Object.fromEntries(BAT_POS.filter(p=>p!=='DH').map((p,i)=>[p,x.selected[BAT_POS.indexOf(p)].uniqueId])),starter:x.ps[day%5],relief:x.ps.slice(5,11)};}
 const selected=[],used=new Set();
 const available=catalog.filter(c=>!c.legendKind);const pool=[...available.filter(c=>c.team===name),...available].sort((a,b)=>(a.team===name?0:1)-(b.team===name?0:1)||overall(b)-overall(a));
 for(const pos of BAT_POS){const c=pool.find(c=>!used.has(c.playerId)&&eligible(c,pos));if(!c)throw new Error('해당 포지션의 검증된 선수가 부족합니다: '+pos);used.add(c.playerId);selected.push({...c,uniqueId:`AI-${name}-${c.id}`});}
 const ps=pool.filter(c=>c.pos==='P'&&!used.has(c.playerId)).filter((c,i,arr)=>arr.findIndex(p=>p.playerId===c.playerId)===i).slice(0,11).map(c=>({...c,uniqueId:`AI-${name}-${c.id}`}));
 cached[name]={selected,ps};return {name,batters:selected,fieldPositions:Object.fromEntries(BAT_POS.filter(p=>p!=='DH').map(p=>[p,selected[BAT_POS.indexOf(p)].uniqueId])),starter:ps[day%5],relief:ps.slice(5,11)};
}
function addStats(target,source){for(const [id,s] of Object.entries(source)){if(!target[id])target[id]={...s};else for(const [k,v] of Object.entries(s))if(typeof v==='number'&&k!=='playerId')target[id][k]=(target[id][k]||0)+v;}}
export function simulateDay(season,userTeam,catalog,rng=Math.random,playedResult=null){
 if(season.day>=144)throw new Error('정규시즌이 종료되었습니다.');
 const s=structuredClone(season),games=schedule()[s.day];let result;
 for(const [h,a] of games){const home=h===userTeam.name?userTeam:buildTeam(h,catalog,s.day),away=a===userTeam.name?userTeam:buildTeam(a,catalog,s.day);const isUser=h===userTeam.name||a===userTeam.name;
  if(isUser&&playedResult&&(playedResult.home!==h||playedResult.away!==a))throw Error('경기 일정이 일치하지 않습니다.');
  const res=isUser&&playedResult?playedResult:playGame(home,away,{rng,bonusHome:h===userTeam.name?userTeam.bonus:0,bonusAway:a===userTeam.name?userTeam.bonus:0});
  const hs=s.standings[h],as=s.standings[a];hs.rf+=res.homeScore;hs.ra+=res.awayScore;as.rf+=res.awayScore;as.ra+=res.homeScore;
  if(res.homeScore===res.awayScore){hs.d++;as.d++;}else if(res.homeScore>res.awayScore){hs.w++;as.l++;}else{as.w++;hs.l++;}
  if(h===userTeam.name||a===userTeam.name){result=res;addStats(s.batters,res.batters);addStats(s.pitchers,res.pitchers);s.history.unshift({day:s.day+1,...res,batters:undefined,pitchers:undefined});}
 }
 s.day++;return {season:s,result};
}
export function advancePlayers(cards,participants,starterId,rng=Math.random){const ids=new Set(participants.map(c=>c.uniqueId));return cards.map(c=>{
 const next={...c,fatigue:Math.max(0,(c.fatigue||0)-6)};if(!ids.has(c.uniqueId))return next;
 const xp=(c.xp||0)+1;next.training=c.training||0;next.xp=xp;
 next.condition=Math.max(-2,Math.min(2,(c.condition||0)+(rng()<.2?(rng()<.5?-1:1):0)));
 if(c.uniqueId===starterId)next.fatigue=Math.min(100,next.fatigue+30);return next;
 });}
export function trainStat(card,key){if(!(key in ratings(card)))throw new Error('선수에게 없는 능력치입니다.');if(!(card.training>0))throw new Error('성장 포인트가 없습니다.');const next={...card,training:card.training-1,growth:{...card.growth,[key]:(card.growth?.[key]||0)+1}};next.ovr=overall(next);return next;}
export function startPostseason(season){const ranked=sortedStandings(season).map(([t])=>t);return {ranked,stage:0,wins:[0,0],match:[ranked[3],ranked[4]],games:[],champion:null};}
export function rotationIndex(season,postGames=season?.postseason?.games?.length||0){const day=Number(season?.day)||0;return (day+(day>=144?postGames:0))%5;}
export function recordPostseasonGame(post,game){const p=structuredClone(post);if(p.champion)return p;const [a,b]=p.match;if(game.home!==a||game.away!==b)throw Error('포스트시즌 대진과 경기 결과가 일치하지 않습니다.');if(![game.homeScore,game.awayScore].every(n=>Number.isInteger(n)&&n>=0))throw Error('포스트시즌 점수를 확인해주세요.');
 // Fourth place needs one win or a tie; fifth place needs two wins.
 if(game.homeScore===game.awayScore){if(p.stage===0)p.wins[0]++;}else p.wins[game.homeScore>game.awayScore?0:1]++;
 p.games.unshift({...game,batters:undefined,pitchers:undefined,stage:p.stage});
 const targets=p.stage===0?[1,2]:[p.stage===3?4:3,p.stage===3?4:3];const winner=p.wins[0]>=targets[0]?a:p.wins[1]>=targets[1]?b:null;
 if(winner){if(p.stage===3)p.champion=winner;else{p.stage++;p.match=[p.ranked[3-p.stage],winner];p.wins=[0,0];}}return p;
}
export function playPostseason(post,userTeam,catalog,rng=Math.random){if(post.champion)return structuredClone(post);const [a,b]=post.match;const game=playGame(a===userTeam.name?userTeam:buildTeam(a,catalog,post.games.length),b===userTeam.name?userTeam:buildTeam(b,catalog,post.games.length),{rng,bonusHome:a===userTeam.name?userTeam.bonus||0:0,bonusAway:b===userTeam.name?userTeam.bonus||0:0});return recordPostseasonGame(post,game);}
