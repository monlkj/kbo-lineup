'use client';

import {BookOpen, CalendarCheck, ClipboardList, Coins, Gift, Mail, Package, Settings, Shield, ShoppingCart, Sparkles, Swords, Trophy, Users} from 'lucide-react';
import './club-home.css';

const sections=[
 {label:'대전',detail:'랭킹 대전',icon:Swords},
 {label:'스페셜',detail:'이벤트 경기',icon:Sparkles},
 {label:'클럽',detail:'클럽 대전',icon:Users},
 {label:'팀 관리',detail:'라인업 · 강화 · 스카우트',icon:Shield,to:'TEAM_MANAGE'},
 {label:'도전 과제',detail:'미션 및 보상',icon:ClipboardList},
 {label:'상점',detail:'선수팩 · 성장 아이템',icon:ShoppingCart,to:'SHOP'},
 {label:'리그 코인 상점',icon:Coins,to:'LEAGUE_SHOP'},
 {label:'선수 도감',detail:'시즌별 선수 기록',icon:BookOpen,to:'ARCHIVE'},
 {label:'이벤트',detail:'기간 한정 행사',icon:Gift},
];

export default function ClubHome({team,season,coins,mailCount,onNavigate,onMail,onInventory,onSettings,onAttendance,onPending}){
 return <section className="club-home" aria-label="메인 메뉴">
  <div className="club-home-board">
   <button type="button" className="club-home-league" onClick={()=>onNavigate('LEAGUE')}>
    <span className="club-home-season"><Trophy size={18} aria-hidden="true"/> {season?.year??2026} 시즌</span>
    <span className="club-home-league-name">리그</span>
    <span className="club-home-league-progress">{team} · {season?.day??0} / 144경기</span>
    <span className="club-home-league-action">리그 입장 <span aria-hidden="true">→</span></span>
   </button>
   <div className="club-home-tiles">
    {sections.map(({label,detail,icon:Icon,to})=><button type="button" key={label}
     className={to?'club-home-tile':'club-home-tile is-upcoming'} onClick={()=>to?onNavigate(to):onPending(label)}>
     <Icon size={23} aria-hidden="true"/>
     <strong>{label}</strong>
     <span>{to==='LEAGUE_SHOP'?`보유 ${coins.toLocaleString()} 코인`:detail}</span>
     {!to&&<small>준비 중</small>}
    </button>)}
   </div>
  </div>
  <nav className="club-home-dock" aria-label="바로가기">
   <button type="button" onClick={onMail}><Mail size={20} aria-hidden="true"/>우편함 {mailCount>0&&<span>{mailCount}</span>}</button>
   <button type="button" onClick={onInventory}><Package size={20} aria-hidden="true"/>보관함</button>
   <button type="button" onClick={()=>onPending('친구')}><Users size={20} aria-hidden="true"/>친구 <small>준비 중</small></button>
   <button type="button" onClick={onAttendance}><CalendarCheck size={20} aria-hidden="true"/>출석 보상</button>
   <button type="button" onClick={onSettings}><Settings size={20} aria-hidden="true"/>설정</button>
  </nav>
 </section>;
}
