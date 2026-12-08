'use client';
import './award-card.css';
import {useState,useRef,useEffect} from 'react';
import {usePlayerPreferences} from './player-preferences.jsx';
import {cardLevel,levelLimit} from './growth-rules.js';
import {LEGEND_CATALOG} from './legend-registry.js';
import {materialLegends} from './legend-materials.js';
import {overall,ratings,BATTING,PITCHING} from './manager-engine';

const TEAM_COLORS={KIA:'#b61835','해태':'#a50f25','삼성':'#2161bb',LG:'#b20d42','두산':'#24304c',OB:'#24304c',KT:'#a3242c',SSG:'#bf1834',SK:'#c92a37','롯데':'#174782','한화':'#e86b16','빙그레':'#d66b1c',NC:'#275e94','키움':'#7d2443','넥센':'#7d2443','현대':'#178565'};
const GRADE_MARK={NORMAL:'N',RARE:'R',SPECIAL:'SP',HERO:'H',PLATINUM:'P',SIGNATURE:'S',LEGEND:'L'};
const GRADE_LABEL={NORMAL:'노말',RARE:'레어',SPECIAL:'스페셜',HERO:'히어로',PLATINUM:'플래티넘',SIGNATURE:'시그니처',LEGEND:'레전드'};
// KBO's archive illustrations are keyed to the catalog season to avoid mixing uniforms.
const awardArtwork = new Map(
 LEGEND_CATALOG.filter(card => card.photoStyle === 'archive-poster' && card.baseSeasonId && card.photo)
  .map(card => [card.baseSeasonId, card.photo]),
);

export default function PlayerCard({card,onClick,role,selected=false,className='',large=false,compact=false,inspectable=true,deferSingleClick=true,hideRatings=false}){
 const [failedSources,setFailedSources]=useState([]),clickTimer=useRef(null),latestClick=useRef(onClick),lastTouch=useRef(0),pointerType=useRef('mouse'),lastInspect=useRef(0);latestClick.current=onClick;
 useEffect(()=>()=>clearTimeout(clickTimer.current),[]);
 const inspect=e=>{if(!inspectable)return;e?.preventDefault();e?.stopPropagation();clearTimeout(clickTimer.current);if(Date.now()-lastInspect.current<180)return;lastInspect.current=Date.now();window.dispatchEvent(new CustomEvent('kbo:inspect-player',{detail:card}));};
 const click=e=>{const touch=pointerType.current==='touch'&&e.detail!==0,now=Date.now();if(inspectable&&touch&&now-lastTouch.current<330){lastTouch.current=0;inspect(e);return;}if(touch)lastTouch.current=now;if(inspectable&&e.detail>=2){e.preventDefault();e.stopPropagation();return;}if(deferSingleClick&&inspectable&&e.detail!==0){clearTimeout(clickTimer.current);clickTimer.current=setTimeout(()=>latestClick.current?.(),touch?340:250);}else latestClick.current?.();};

 const preferences=usePlayerPreferences();
 const materials=materialLegends(card);
 const eraSignature=card.grade==='SIGNATURE'&&card.cardType==='ERA_SIGNATURE';
 const grade=card.grade||'NORMAL',position=role||card.pos,ovr=overall(card),legendKind=card.legendKind||'CLASSIC';
 const stats=ratings(card),statLabels=card.pos==='P'?PITCHING:BATTING;
 const awardDesigns=[['MVP','mvp','MVP'],['골든글러브','glove','골글'],['올스타','allstar','올스타']];
 const seasonAwards=awardDesigns.filter(([type])=>card.awards?.some(award=>award.type===type&&String(award.year)===String(card.year)));
 const awardTheme=seasonAwards[0]?.[1];
 const artwork=awardTheme&&grade!=='LEGEND'&&awardArtwork.get(`${card.playerId}-${card.year}`);
 const useArtwork=Boolean(artwork&&!failedSources.includes(artwork));
 const photo=useArtwork?artwork:card.photo;
 const label=`${grade==='LEGEND'?'전체 연도':card.year} ${card.team} ${card.name} · ${eraSignature?'연대 시그니처':GRADE_LABEL[grade]||grade} ${hideRatings?'':`· OVR ${ovr} `}· ${position}${seasonAwards.length?' · '+seasonAwards.map(([type])=>type).join(' · '):''}`;
 const contents=<><span className="card-preference-badges">{preferences.locked.has(card.uniqueId)&&<span aria-label="잠금 카드">🔒</span>}{preferences.favorites.has(card.uniqueId)&&<span aria-label="즐겨찾는 카드">★</span>}</span>{grade==='LEGEND'&&<><span className="legend-corner-crest">LEGEND</span><span className="legend-kind-banner">{({CLASSIC:'LEGEND',LIVING:'LIVING LEGEND',NATIONAL:'KOREA LEGEND'})[legendKind]}</span><span className="legend-sparkles" aria-hidden="true"/></>}<span className="card-frame-ornament" aria-hidden="true"/><div className="card-team-pattern" aria-hidden="true"/><div className="card-photo-window">{photo&&!failedSources.includes(photo)?<img key={photo} src={photo} alt="" draggable={false} loading="lazy" onError={()=>setFailedSources(sources=>[...sources,photo])}/>:<div className="card-photo-missing">사진 확인 중</div>}</div><div className="card-foil" aria-hidden="true"/>{grade==='SIGNATURE'&&<span className="card-signature-ink" aria-hidden="true">{card.name}</span>}{!hideRatings&&<b className="card-overall">{ovr}</b>}<div className="card-grade-mark" aria-label={GRADE_LABEL[grade]||grade}>{eraSignature?'S+':GRADE_MARK[grade]||grade}</div><div className="card-team-name">{card.team}</div><div className="card-grade-wordmark">{grade}</div>{!compact&&<div className="card-position-chips">{(card.positions||[card.pos]).slice(0,3).map(pos=><b key={pos}>{pos}</b>)}</div>}{card.upgrade>0&&<b className="card-upgrade">+{card.upgrade}</b>}<div className="card-caption">{card.legendKind==='NATIONAL'&&<b className="national-card-label">국가대표 레전드</b>}{card.cardType==='NATIONAL'&&<b className="national-card-label">대한민국 국가대표</b>}{eraSignature&&<b className="era-card-label">{Math.floor(card.year/10)*10}년대 시그니처</b>}{awardTheme&&<div className="card-award-badges">{seasonAwards.map(([type,key,caption])=><span key={key} className={`card-award-badge award-badge-${key}`} title={type}>{caption}</span>)}</div>}<div className="card-player-name">{card.name}{grade!=='LEGEND'&&<i>&apos;{String(card.year).slice(-2)}</i>}</div>{!compact&&!hideRatings&&<div className="card-attributes" style={{'--stat-columns':Object.keys(stats).length}}>{Object.entries(stats).map(([key,value])=><div key={key}><small>{statLabels[key]}</small><b>{value}</b></div>)}</div>}<div className="card-footer"><b>Lv.{cardLevel(card)}</b><b>{position}</b></div>{!compact&&<div className="card-experience"><div style={{width:cardLevel(card)/levelLimit(card)*100+'%'}}/><small>{cardLevel(card)}/{levelLimit(card)}</small></div>}</div>{selected&&<div className="card-selected-flag">선택 / 편성</div>}</>;
 const props={className:`classic-player-card grade-${grade.toLowerCase()} ${selected?'is-selected':''} ${large?'card-large':''} ${compact?'card-compact':''} ${card.grade==='LEGEND'?'legend-kind-'+legendKind.toLowerCase():''} ${eraSignature?'era-signature-card':''} ${card.photoStyle||''} ${hideRatings?'ratings-hidden':''} ${className}`,style:{'--team-accent':TEAM_COLORS[card.team]||'#39748e'},'data-award-theme':awardTheme,'data-award-artwork':useArtwork?'archive':undefined,'data-player-id':card.uniqueId||card.id,'data-legend-kind':grade==='LEGEND'?legendKind:undefined,'aria-label':label,title:inspectable?`${label} · 두 번 눌러 상세 정보`:label,onPointerDown:e=>{pointerType.current=e.pointerType;},onDoubleClick:inspect,onClick:click,onKeyDown:e=>{if(inspectable&&((e.key==='Enter'&&!onClick)||e.key==='Enter'&&e.altKey)){inspect(e);}},...(onClick?{}:{tabIndex:0,role:'button'})};
 const body=onClick?<button {...props} type="button">{contents}</button>:<article {...props}>{contents}</article>;return materials.length?<div className="material-card-wrap">{body}<button type="button" className="legend-material-badge" aria-label={`${card.name} 레전드 재료 확인`} title="레전드 재료 확인" onClick={e=>{e.preventDefault();e.stopPropagation();clearTimeout(clickTimer.current);window.dispatchEvent(new CustomEvent('kbo:legend-material',{detail:{card,targets:materials}}));}}>L</button></div>:body;
}
