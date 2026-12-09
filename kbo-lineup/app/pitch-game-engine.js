import {ratings,TACTICS} from './manager-engine.js';
import {chooseGamePitcher,BULLPEN_ROLES,normalizePitchingStaff} from './pitching-rules.js';
import {battingSkillBonuses,activeSkillNames,intimidationModifiers,pitcherSkillEffects,boostedPitcherStats} from './skill-effects.js';
import {createPitch,evaluateSwing,aiSwing,flightInfo,clamp} from './pitch-physics.js';
const POSITIONS={P:[0,-18.44],C:[0,1.8],'1B':[24,-24],'2B':[13,-35],SS:[-13,-35],'3B':[-24,-24],LF:[-32,-75],CF:[0,-88],RF:[34,-75]};
const norm=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function fieldingResolution(ball,fielders,batter,action=null,bases=[],outs=0){
 if(ball.homeRun)return {type:'HOMERUN',bases:4,text:'홈런',fieldTime:ball.hangTime};
 const sorted=fielders.map(f=>({...f,distance:norm({x:f.x,z:f.z},ball.landing)})).sort((a,b)=>a.distance/(4.5+a.stats.speed*.025)-b.distance/(4.5+b.stats.speed*.025)),fielder=action?.fielderId?sorted.find(f=>f.id===action.fielderId)||sorted[0]:sorted[0],runSpeed=4.5+fielder.stats.speed*.025,arrival=fielder.distance/runSpeed,manual=action?.kind==='FIELD';
 let reachTime=arrival;if(manual){const elapsed=clamp(action.elapsed||0,0,12),pos=action.position||{x:fielder.x,z:fielder.z},maximum=elapsed*runSpeed,dx=pos.x-fielder.x,dz=pos.z-fielder.z,length=Math.hypot(dx,dz),k=length>maximum&&length?maximum/length:1,actual={x:fielder.x+dx*k,z:fielder.z+dz*k};reachTime=elapsed+norm(actual,ball.landing)/runSpeed;const caught=action.caughtAt;if(Number.isFinite(caught)&&caught>=0&&caught<=elapsed&&norm(actual,ball.landing)<2.3&&Math.hypot(actual.x-fielder.x,actual.z-fielder.z)<=caught*runSpeed+2)reachTime=Math.min(reachTime,caught);}
 const catchable=ball.launch>12&&reachTime<=ball.hangTime+.1;
 if(catchable)return {type:'OUT',text:'뜬공 아웃',fielderId:fielder.id,position:fielder.position,fieldTime:Math.max(reachTime,ball.hangTime),bases:0};
 const fieldTime=Math.max(ball.hangTime,reachTime)+.35,target=action?.throwBase||1,base={1:{x:19.4,z:-19.4},2:{x:0,z:-38.8},3:{x:-19.4,z:-19.4},4:{x:0,z:0}}[target]||{x:19.4,z:-19.4},throwSpeed=16+fielder.stats.field*.14,throwTime=norm(ball.landing,base)/throwSpeed+.35,runnerTime=27.43/(5.2+batter.speed*.025);
 if(ball.launch<12&&target>1&&bases.slice(0,target-1).every(Boolean)&&bases.length>=target-1&&fieldTime+throwTime<runnerTime){const double=target===2&&outs<2&&fieldTime+throwTime+1.4<runnerTime;return {type:double?'DOUBLE_PLAY':'FORCE_OUT',text:double?'병살타':`${target===4?'홈':target+'루'} 포스 아웃`,fielderId:fielder.id,fieldTime,throwTime,throwBase:target,runnerOutIndex:target-2,bases:0};}
 if(ball.launch<12&&target===1&&fieldTime+throwTime<runnerTime)return {type:'OUT',text:'땅볼 아웃',fielderId:fielder.id,position:fielder.position,fieldTime,throwBase:target,throwTime,bases:0};
 const hitBases=fieldTime+throwTime>9.4?3:fieldTime+throwTime>6.2?2:1;return {type:'HIT',text:hitBases===3?'3루타':hitBases===2?'2루타':'안타',fielderId:fielder.id,position:fielder.position,fieldTime,throwBase:target,throwTime,bases:hitBases};
}
export function* playPitchGame(home,away,{rng=Math.random,club=home.name,bonusHome=0,bonusAway=0,intimidation=true,pitcherSkills=true}={}){
 const teams=[away,home],bonus=[bonusAway,bonusHome],score=[0,0],innings=[[],[]],batters={},pitchers={},pitchingLog=[],cursor=[0,0],usage=[{},{}];let lastPlay=null,pitchNumber=0;
 const bs=c=>batters[c.uniqueId]??=( {name:c.name,playerId:c.playerId,ab:0,h:0,hr:0,rbi:0,bb:0,so:0,r:0,sb:0} );
 const ps=c=>pitchers[c.uniqueId]??=({name:c.name,playerId:c.playerId,outs:0,er:0,so:0,bb:0,h:0,w:0,l:0,sv:0,pitches:0});
 const buffs=teams.map(t=>battingSkillBonuses(t.batters));
 for(let inning=1;inning<=12;inning++){
  for(let side=0;side<2;side++){
   if(side===1&&inning>=9&&score[1]>score[0]){innings[1].push('X');continue;}
   const offense=teams[side],defense=teams[1-side],selected=chooseGamePitcher(defense,inning-1,score[1-side]-score[side],usage[1-side],ps(defense.starter).er);let pitcher=selected.pitcher,outs=0,bases=[null,null,null],runs=0;
   pitchingLog.push({team:defense.name,inning,pitcherId:pitcher.uniqueId,name:pitcher.name,role:selected.role});
   const run=c=>{runs++;bs(c).r++;};
   const frame=(batter,balls,strikes,extra={})=>({inning,side,offense:offense.name,defense:defense.name,batter:{uniqueId:batter.uniqueId,name:batter.name,photo:batter.photo,stats:{...bs(batter)}},pitcher:{uniqueId:pitcher.uniqueId,name:pitcher.name,photo:pitcher.photo},outs,bases:bases.map(c=>c?.name||null),homeScore:score[1]+(side===1?runs:0),awayScore:score[0]+(side===0?runs:0),cursor:cursor[side],balls,strikes,pitchNumber,lastPlay,usedPitchers:[...usage[1-side].used],...extra});
   const change=action=>{if(action.club!==defense.name)throw Error('수비 중인 팀 투수만 교체할 수 있습니다.');const next=defense.relief.find(p=>p?.uniqueId===action.pitcherId);if(!next||usage[1-side].used.has(next.uniqueId))throw Error('등판하지 않은 불펜 투수를 선택하세요.');pitcher=next;ps(pitcher);Object.assign(usage[1-side],{current:pitcher,manual:true,role:'직접 교체 · '+BULLPEN_ROLES[defense.relief.findIndex(c=>c?.uniqueId===next.uniqueId)]});usage[1-side].used.add(next.uniqueId);pitchingLog.push({team:defense.name,inning,pitcherId:next.uniqueId,name:next.name,role:usage[1-side].role});};
   for(let plate=0;outs<3&&plate<100;plate++){
    const index=cursor[side]%9,batter=offense.batters[index],b=bs(batter),raw=ratings(batter),tactic=TACTICS[offense.tactic]||TACTICS.BALANCED,br=Object.fromEntries(Object.entries(raw).map(([k,v])=>[k,v+(buffs[side][index]?.[k]||0)+(tactic[k]||0)+bonus[side]]));let balls=0,strikes=0,done=false;
    const pressure=intimidation?intimidationModifiers(batter):null;
    const inducedMistake=Boolean(pressure?.mistakeChance&&rng()<pressure.mistakeChance);
    const preparePitch=(type,aim,quality,stats,isMistake,effects)=>{
     const pitch=createPitch(type,aim,quality,stats,rng);
     if(pitch.type==='FASTBALL'&&effects?.risingArc)pitch.risingArc=effects.risingArc;
     if(pitch.type!=='FASTBALL'&&effects?.extraBreak)pitch.extraBreak=effects.extraBreak;
     return isMistake?{...pitch,x:pitch.x*.3,y:1.15+(pitch.y-1.15)*.3,inducedMistake:true}:pitch;
    };
    for(let pitchCount=0;!done&&pitchCount<30;pitchCount++){
     let control,pitch,pr=ratings(pitcher),p=ps(pitcher),outcome;const beforeRuns=runs,isMistake=inducedMistake&&pitchCount===0,swingBonus=(pressure?.hitBonus||0)+(isMistake?pressure.mistakeHitBonus:0);
     const currentEffects=()=>pitcherSkills?pitcherSkillEffects(pitcher,p.outs,bases.filter(Boolean).length):null;
     let effects=currentEffects();
     if(effects)pr=boostedPitcherStats(pr,effects);
     const contactBonus=()=>swingBonus-(effects?.hitSuppression||0)-((effects?.veteran||0)+(effects?.endurance||0))*.001-(pitch.extraBreak||0)*.35;
     if(defense.name===club){do{control=yield frame(batter,balls,strikes,{phase:'AIM'});if(control?.kind==='SUB_PITCHER'){change(control);p=ps(pitcher);effects=currentEffects();pr=effects?boostedPitcherStats(ratings(pitcher),effects):ratings(pitcher);}}while(control?.kind==='SUB_PITCHER');pitch=preparePitch(control?.pitch||'FASTBALL',control?.aim||{x:(rng()-.5)*.8,y:.65+rng()},control?.quality??.75,pr,isMistake,effects);const suggested=aiSwing(pitch,br,rng);yield frame(batter,balls,strikes,{phase:'DEFENSE_FLIGHT',pitch,aiAction:suggested});outcome=evaluateSwing(pitch,suggested,br,rng,contactBonus());}
     else{const type=['FASTBALL','SLIDER','CURVE','CHANGEUP'][Math.floor(rng()*4)],aim={x:(rng()-.5)*1.15,y:.35+rng()*1.65};pitch=preparePitch(type,aim,.8,pr,isMistake,effects);const suggested=aiSwing(pitch,br,rng);control=yield frame(batter,balls,strikes,{phase:'PITCH',pitch,aiAction:suggested});outcome=evaluateSwing(pitch,control||suggested,br,rng,contactBonus());}
     pitchNumber++;p.pitches++;
     if(outcome.type==='BALL'){balls++;lastPlay={name:batter.name,text:'볼',runs:0};if(balls>=4){b.bb++;p.bb++;if(bases[0]){if(bases[1]){if(bases[2]){run(bases[2]);b.rbi++;}bases[2]=bases[1];}bases[1]=bases[0];}bases[0]=batter;done=true;lastPlay={name:batter.name,text:'볼넷',runs:runs-beforeRuns};}}
     else if(['STRIKE','MISS','FOUL'].includes(outcome.type)){if(outcome.type!=='FOUL'||strikes<2)strikes++;lastPlay={name:batter.name,text:outcome.type==='FOUL'?'파울':outcome.type==='MISS'?'헛스윙':'스트라이크',runs:0};if(strikes>=3){b.ab++;b.so++;p.so++;p.outs++;outs++;done=true;lastPlay={name:batter.name,text:'삼진 아웃',runs:0};}}
     else{b.ab++;const ball=flightInfo(outcome),fielders=Object.entries(POSITIONS).map(([position,[x,z]])=>{const id=defense.fieldPositions?.[position],card=position==='P'?pitcher:defense.batters.find(c=>c.uniqueId===id)||defense.batters.find(c=>(c.positions||[c.pos]).includes(position))||defense.batters[0];return {id:card.uniqueId,name:card.name,position,x,z,stats:position==='P'?{speed:55,field:70}:ratings(card)};});const fieldAction=yield frame(batter,balls,strikes,{phase:'FIELD',ball,fielders});const result=fieldingResolution(ball,fielders,br,defense.name===club?fieldAction:null,bases,outs);if(['DOUBLE_PLAY','FORCE_OUT'].includes(result.type)){const before=[...bases],count=result.type==='DOUBLE_PLAY'?2:1;outs+=count;p.outs+=count;if(result.type==='DOUBLE_PLAY')bases[0]=null;else{for(let j=result.runnerOutIndex;j>0;j--)bases[j]=before[j-1];bases[0]=batter;}}else if(result.type==='OUT'){outs++;p.outs++;}else{b.h++;p.h++;const n=result.bases;if(n===4){b.hr++;for(const c of bases)if(c){run(c);b.rbi++;}run(batter);b.rbi++;bases=[null,null,null];}else{for(let i=2;i>=0;i--)if(bases[i]){if(i+n>=3){run(bases[i]);b.rbi++;}else bases[i+n]=bases[i];bases[i]=null;}bases[n-1]=batter;}}done=true;lastPlay={name:batter.name,text:result.text,runs:runs-beforeRuns,ball,result};}
     p.er+=runs-beforeRuns;
    }
    if(!done){b.ab++;b.so++;ps(pitcher).so++;ps(pitcher).outs++;outs++;lastPlay={name:batter.name,text:'삼진 아웃',runs:0};}
    cursor[side]++;
    if(side===1&&inning>=9&&score[1]+runs>score[0])break;
   }
   score[side]+=runs;innings[side].push(runs);
  }
  if(inning>=9&&score[0]!==score[1])break;
 }
 if(score[0]!==score[1]){const winner=score[0]>score[1]?0:1,loser=1-winner;ps(usage[winner].current||teams[winner].starter).w++;ps(usage[loser].current||teams[loser].starter).l++;const closer=normalizePitchingStaff({relief:teams[winner].relief}).relief[5];if(closer&&usage[winner].current?.uniqueId===closer.uniqueId&&Math.abs(score[0]-score[1])<=3)ps(closer).sv++;}
 return {home:home.name,away:away.name,homeScore:score[1],awayScore:score[0],innings,batters,pitchers,pitchingLog,pitchNumber,lastPlay,tactics:{[home.name]:home.tactic||'BALANCED',[away.name]:away.tactic||'BALANCED'},skillEffects:{[home.name]:activeSkillNames(home.batters),[away.name]:activeSkillNames(away.batters)}};
}
