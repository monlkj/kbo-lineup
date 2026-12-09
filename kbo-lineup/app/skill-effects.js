import definitions from '../data/skill-effects.json' with {type:'json'};
export const SKILL_EFFECTS=definitions.skills;
const BAT_STATS=['contact','power','eye','speed','field'];
function activeSkills(card){if(card?.pos==='P'||card?.grade!=='LEGEND')return [];const seen=new Set();return (card.skills||[]).flatMap(skill=>{const effect=SKILL_EFFECTS.find(e=>e.enabled&&e.type==='batter'&&e.name===skill.name);if(skill.grade!=='LEGEND'||!effect||seen.has(skill.name)||!['E','D','C','B','A','S'].includes(skill.level))return [];seen.add(skill.name);return [{skill,effect}];});}
// Bonuses are temporary: never write them into a card's growth, upgrade or base OVR.
export function battingSkillBonuses(batters){const bonuses=batters.map(()=>Object.fromEntries(BAT_STATS.map(k=>[k,0])));batters.forEach((card,index)=>{for(const {skill,effect} of activeSkills(card)){const p=effect.parameters;switch(skill.name){case '핵심타자':{const x=p.x[skill.level];bonuses[index].power+=x;if(batters.length>1)bonuses[(index+batters.length-1)%batters.length].power+=2*x;break;}case '베테랑':for(const k of BAT_STATS)bonuses[index][k]+=p.OO[skill.level];break;case '대포군단':bonuses[index].power+=p.amount[skill.level];break;case '타격의 달인':bonuses[index].contact+=p.OO[skill.level];bonuses[index].eye+=p.OO[skill.level];break;}}});return bonuses;}
export function activeSkillNames(batters){return [...new Set(batters.flatMap(c=>activeSkills(c).map(x=>x.skill.name)))];}
export function skillEffectDescription(skill,pos){const pitcherEffect=pos==='P'&&pitcherSkillDescription(skill);if(pitcherEffect)return pitcherEffect;const e=SKILL_EFFECTS.find(e=>e.name===skill.name&&e.type===(pos==='P'?'pitcher':'batter')&&e.grade===skill.grade);if(!e?.enabled)return '효과 미설정 · 경기 적용 대기';const p=e.parameters;switch(skill.name){case '위압감':return `자기 타석에서 실투 유발 +${p.mistake_induction[skill.level]} · 안타 능력 +${p.hit_ability[skill.level]} (히든 능력치)`;case '핵심타자':return `자기 파워 +${p.x[skill.level]} · 이전 타순 타자 파워 +${2*p.x[skill.level]} (1번이면 9번)`;case '베테랑':return `자기 정확·파워·선구·주력·수비 각각 +${p.OO[skill.level]}`;case '대포군단':return `자기 파워 +${p.amount[skill.level]}`;case '타격의 달인':return `자기 정확·선구 각각 +${p.OO[skill.level]}`;default:return '효과 미설정 · 경기 적용 대기';}}

// Hidden ability points are converted using this game's tuning, not official game rates.
export function intimidationModifiers(card){const entry=activeSkills(card).find(x=>x.skill.name==='위압감');if(!entry)return {mistakeInduction:0,hitAbility:0,mistakeChance:0,hitBonus:0,mistakeHitBonus:0};const {skill,effect}=entry,convert=effect.conversion,mistakeInduction=effect.parameters.mistake_induction[skill.level],hitAbility=effect.parameters.hit_ability[skill.level];return {mistakeInduction,hitAbility,mistakeChance:mistakeInduction*convert.probability_per_hidden_point,hitBonus:hitAbility*convert.probability_per_hidden_point,mistakeHitBonus:convert.hit_bonus_on_induced_mistake};}
export function intimidationAtBat(card,baseHitChance,rng=Math.random){const m=intimidationModifiers(card);if(!m.mistakeInduction)return {hitChance:baseHitChance,inducedMistake:false};const inducedMistake=rng()<m.mistakeChance;return {hitChance:Math.max(0,Math.min(.43,baseHitChance+m.hitBonus+(inducedMistake?m.mistakeHitBonus:0))),inducedMistake};}

const PITCH_LEVELS=['E','D','C','B','A','S'];
const VETERAN_BOOST=[5,7,10,15,18,20];
const SUPERSTAR_POINTS=[4,8,12,16,20,24];

function pitcherSkillLevel(card,name){
 if(card?.pos!=='P'||card.grade!=='LEGEND')return -1;
 const skill=card.skills?.find(s=>s.name===name&&s.grade==='LEGEND'&&PITCH_LEVELS.includes(s.level));
 return PITCH_LEVELS.indexOf(skill?.level);
}

export function pitcherSkillEffects(card,outs,runnerCount){
 const veteran=pitcherSkillLevel(card,'베테랑');
 const arsenal=pitcherSkillLevel(card,'팔색조');
 const superstar=pitcherSkillLevel(card,'슈퍼스타');
 const stamina=pitcherSkillLevel(card,'투혼');
 const rising=pitcherSkillLevel(card,'라이징 패스트볼');
 return {
  veteran:VETERAN_BOOST[veteran]||0,
  endurance:stamina<0?0:Math.min(9,Math.floor(outs/3)),
  extraBreak:(arsenal+1)*.015,
  hitSuppression:(SUPERSTAR_POINTS[superstar]||0)*(1+runnerCount*.5)*.001,
  risingArc:(rising+1)*.02,
 };
}

export function boostedPitcherStats(stats,effects){
 const {veteran,endurance}=effects;
 return {
  ...stats,control:stats.control+veteran+endurance,stuff:stats.stuff+veteran+endurance,
  stamina:stats.stamina+veteran,fastball:stats.fastball+veteran,breaking:stats.breaking+veteran,
 };
}

function pitcherSkillDescription(skill){
 const level=PITCH_LEVELS.indexOf(skill.level);
 if(skill.grade!=='LEGEND'||level<0)return '';
 switch(skill.name){
  case '베테랑':return `자기 제구·구위·체력·직구·변화 각각 +${VETERAN_BOOST[level]}`;
  case '팔색조':return `변화구 휘는 폭 증가 (직접 플레이 +${(level+1)*1.5}cm, 자동 경기 변화구 위력 반영)`;
  case '슈퍼스타':return `피안타 감소 능력 +${SUPERSTAR_POINTS[level]} · 주자 1/2/3명일 때 기본 효과의 1.5/2/2.5배`;
  case '투혼':return '본인이 잡은 아웃 3개마다 제구·구위 +1 (최대 +9)';
  case '라이징 패스트볼':return '직접 플레이에서 직구가 살짝 떠오르는 것처럼 보입니다.';
  default:return '';
 }
}
