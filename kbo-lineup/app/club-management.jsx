'use client';

import {Activity, ArrowLeft, ArrowLeftRight, BookOpen, Boxes, ChartNoAxesCombined, ClipboardList, Dumbbell, Layers, Package, ScanSearch, Shield, Sparkles, Star, TrendingUp, Users} from 'lucide-react';
import './club-home.css';

const groups=[
 {title:'강화·특수훈련',icon:Dumbbell,items:[['선수 강화','TRAIN'],['특수훈련']]},
 {title:'돌파·잠재력',icon:TrendingUp,items:[['한계돌파','LIMIT'],['초월돌파','TRANSCEND'],['잠재력']]},
 {title:'세트덱',icon:Layers,items:[['덱 효과','SET_DECK']]},
 {title:'시너지',icon:Activity,items:[['시너지']]},
 {title:'마스코트',icon:Shield,items:[['마스코트']]},
 {title:'조합·트레이드',icon:ArrowLeftRight,items:[['선수 조합','COMBINE'],['트레이드']]},
 {title:'시그니처',icon:Star,items:[['시그니처 각성','SIGNATURE_AWAKEN'],['연대 각성','ERA_SIGNATURE'],['연대 교환소','ERA_EXCHANGE']]},
 {title:'코치·등급상승',icon:Users,items:[['코치 편성','COACHES'],['선수·코치 등급상승','GRADE_UP']]},
 {title:'스카우트·레전드',icon:ScanSearch,items:[['레전드 스카우트','LEGEND_SCOUT'],['레전드 사진·팀 변경','LEGEND_CUSTOM']]},
 {title:'고유능력',icon:Sparkles,items:[['고유능력 변경','SKILL']]},
 {title:'선수 보관',icon:Boxes,items:[['선수 보유함','ROSTER'],['2군 보관함','RESERVE']]},
 {title:'에픽',icon:ClipboardList,items:[['에픽']]},
];

export default function ClubManagement({onNavigate,onPending}){
 const action=(label,menu)=>menu?onNavigate(menu):onPending(label);
 return <section className="club-management" aria-labelledby="club-management-title">
  <h1 id="club-management-title">팀 관리</h1>
  <div className="club-management-grid">
   <button type="button" className="club-management-lineup" onClick={()=>onNavigate('LINEUP')}>
    <Shield size={32} aria-hidden="true"/>
    <strong>라인업</strong>
    <span>타순 · 로테이션 · 수비 포지션</span>
   </button>
   {groups.map(({title,icon:Icon,items})=><section key={title} className="club-management-tile">
    <h2><Icon size={20} aria-hidden="true"/>{title}</h2>
    <div className="club-management-actions">
     {items.map(([label,menu])=><button type="button" key={label} onClick={()=>action(label,menu)}>
      {label}{!menu&&<small>준비 중</small>}
     </button>)}
    </div>
   </section>)}
  </div>
  <nav className="club-home-dock" aria-label="팀 관리 바로가기">
   <button type="button" onClick={()=>onNavigate('HOME')}><ArrowLeft size={19} aria-hidden="true"/>홈</button>
   <button type="button" onClick={()=>onNavigate('ARCHIVE')}><BookOpen size={19} aria-hidden="true"/>카드 도감</button>
   <button type="button" onClick={()=>onPending('장비')}><Package size={19} aria-hidden="true"/>장비 <small>준비 중</small></button>
   <button type="button" onClick={()=>onPending('전력분석실')}><ChartNoAxesCombined size={19} aria-hidden="true"/>전력분석실 <small>준비 중</small></button>
  </nav>
 </section>;
}
