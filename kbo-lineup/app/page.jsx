"use client";

    import { useState, useEffect, useMemo, useRef } from "react";
import TeamSettings,{teamRequest} from './team-settings.jsx';
import {teamPackPool,YEAR_PACK,yearPackPool,packYears} from './pack-rules.js';
import CoachPackSelector from './coach-pack-selector.jsx';
import CoachPortrait from './coach-portrait.jsx';
import LegendCustomizer from './legend-customizer.jsx';
import {LEGEND_CHANGES,restoreLegendAppearance} from './legend-customization.js';
import {PLATINUM_GUARANTEE,usePlatinumSelect} from './platinum-skill.js';
import {PlayerPreferencesProvider} from './player-preferences.jsx';
import ReserveWorkshop from './reserve-workshop.jsx';
import RosterManagement from './roster-management.jsx';
import {GRADE_TICKETS} from './grade-up.js';
import {ERA_COACH_VOUCHER,ERA_COACH_PRICE} from './era-signature.js';
import {migrateBattingBench} from './batting-bench.js';
import {migratePitching} from './pitching-rules.js';
import {migrateGrowth} from './growth-rules.js';
import {LEGEND_SELECT_SCOUT,migrateScouting,prepareLegend} from './scouting-rules.js';
import {setMaterialBooks,materialLegends,setMaterialDatabase} from './legend-materials.js';
import baseCatalog from '../data/catalog.json';
import nationalCards from '../data/national-cards.json';
import {LEGEND_CATALOG} from './legend-registry.js';
const catalog=[...baseCatalog,...nationalCards,...LEGEND_CATALOG];
import baseCatalogMeta from '../data/catalog-meta.json';
const catalogMeta={...baseCatalogMeta,uniquePlayers:new Set(catalog.map(c=>c.playerId)).size};
import ManagerWorkbench, {PlayerDetail} from './manager-workbench';
import PlayerCard from './player-card';
import {skillEffectDescription} from './skill-effects.js';
import EraExchangeWorkshop from "./era-exchange-workshop.jsx";
import ProgressionWorkshop, {CombinationResult} from './progression-workshop.jsx';
import PlayerFilters from './player-filters.jsx';
import {EMPTY_FILTERS,filterPlayers} from './player-filters.js';
import {simulateLeagueSeries,recordLeagueGame,finishLeagueSeason,advanceLeagueSeason,claimLeagueGoal,buyLeagueSupply,LEAGUE_SHOP,packCardGrade,leagueClub} from './league-progression.js';

import LineupControls from './lineup-controls.jsx';
import {openCoachPacks,COACH_CATALOG,migrateCoachStorage,SELECT_COACH_PACKS} from './coaching.js';
import {grantTestResources} from './test-resources.js';
import {REWARDS,POINT_LOTTERY,startingMail,dailyMail,leagueMail,championMail,normalizeUnclaimedMail,claimMail,openLotteries} from './reward-rules.js';
import {overall,eligible} from './manager-engine';
import {LEGEND_SKILL_RATE,SKILL_DB,generateSingleSkill,generateSkills,sanitizeSkills,changeSkills,playableCard,createStarterSquad,capacity,acquisitionCount,protectedIds,TICKETS,ROSTER_MAX,ROSTER_STEP,EXPAND_STARS} from './club-rules.js';

    const TEAMS = ['KIA', '삼성', 'LG', '두산', 'KT', 'SSG', '롯데', '한화', 'NC', '키움', '해태', 'SK', 'OB', '빙그레', '현대'];

    const SKILL_LEVEL_UP = { 'E': 'D', 'D': 'C', 'C': 'B', 'B': 'A', 'A': 'S' };

    const FULL_DATABASE = catalog.map(c => {
      const grade=c.legendKind?'LEGEND':c.awards.some(a=>['MVP','골든글러브'].includes(a.type))?'PLATINUM':c.awards.some(a=>a.type==='올스타')?'HERO':overall(c)>=75?'SPECIAL':overall(c)>=65?'RARE':'NORMAL';
      return {...c,grade,ovr:overall(c),upgrade:0,tag:c.awards[0]?.type||null,skills:generateSkills(c.pos,grade)};
    });

    setMaterialDatabase(FULL_DATABASE);
    const GRADE_CONFIG = {
        NORMAL: { bg: 'bg-[#94a3b8]', text: 'text-white', border: 'border-[#475569]' },
        RARE: { bg: 'bg-[#3b82f6]', text: 'text-white', border: 'border-[#1e40af]' },
        SPECIAL: { bg: 'bg-[#ef4444]', text: 'text-white', border: 'border-[#991b1b]' },
        HERO: { bg: 'bg-[#22c55e]', text: 'text-white', border: 'border-[#166534]' },
        PLATINUM: { bg: 'bg-[#eab308]', text: 'text-black', border: 'border-[#a16207]' },
        SIGNATURE: { bg: 'bg-[#0f172a]', text: 'text-[#38bdf8]', border: 'border-[#38bdf8]' },
        LEGEND: { bg: 'bg-[#6b21a8]', text: 'text-white', border: 'border-[#d8b4fe]' }
    };

    export default function App() {
      const [teamCode, setTeamCode] = useState('');
      const [password,setPassword]=useState('');
      const [entryMode,setEntryMode]=useState('login');
      const [entryBusy,setEntryBusy]=useState(false);
      const [legacyCode,setLegacyCode]=useState('');
      const account=useRef(null);
      const saveQueue=useRef(Promise.resolve());
      const autosaveError=useRef('');

      const [favTeam, setFavTeam] = useState('');
      const [isLoggedIn, setIsLoggedIn] = useState(false);
      const [currentMenu, setCurrentMenu] = useState('HOME');
      const [isModalOpen, setIsModalOpen] = useState(false);
      const [modalTab, setModalTab] = useState('MAILBOX');
      const [toast, setToast] = useState('');
      const [lastReward, setLastReward] = useState('');
      const [manager, setManager] = useState({});
      setMaterialBooks(manager.scouting?.books);
      const [detailCard,setDetailCard] = useState(null);
      const [materialInfo,setMaterialInfo]=useState(null);
      useEffect(()=>{const inspect=e=>{setMaterialInfo(e.detail);setPackResultMulti([]);setCoachResults([]);};window.addEventListener('kbo:legend-material',inspect);return()=>window.removeEventListener('kbo:legend-material',inspect);},[]);

      const [lotteryResult,setLotteryResult] = useState(null);
      const [coachResults,setCoachResults]=useState([]);

      const [coachPackSelection,setCoachPackSelection]=useState(null);
      const [yearSelectModal,setYearSelectModal]=useState(null);
      const [selectedPackYear,setSelectedPackYear]=useState('');
      const [teamSelectModal, setTeamSelectModal] = useState({ isOpen: false, item: null, count: 1 });
      const [settingsModal, setSettingsModal] = useState(false);
      const [packResultMulti, setPackResultMulti] = useState([]);
      const [visibleCount, setVisibleCount] = useState(30);

      const [currency, setCurrency] = useState({ points: 0, stars: 0 });
      const [mailbox, setMailbox] = useState([]);
      const [inventory, setInventory] = useState([]);
      const [myPlayers, setMyPlayers] = useState([]);
      useEffect(()=>{const inspect=e=>{if(e.detail?.id)setDetailCard(myPlayers.find(c=>c.uniqueId&&c.uniqueId===e.detail.uniqueId)||e.detail);};window.addEventListener('kbo:inspect-player',inspect);return()=>window.removeEventListener('kbo:inspect-player',inspect);},[myPlayers]);
      const [lineup, setLineup] = useState({ CF: null, LF: null, RF: null, SS: null, '2B': null, '3B': null, '1B': null, C: null, DH: null, P: null });

      const [skillSelectedCard, setSkillSelectedCard] = useState(null);
      const [selectedSkillIdx, setSelectedSkillIdx] = useState(null);

      const rosterLimit=capacity(manager,myPlayers.length);
      const protectedPlayers=protectedIds(lineup,manager);
      const [playerFilters,setPlayerFilters]=useState({...EMPTY_FILTERS});
      const filteredOwned=useMemo(()=>filterPlayers(myPlayers,playerFilters,'',manager.favoritePlayerIds||[]),[myPlayers,playerFilters,manager.favoritePlayerIds]);
      const filterControls=(lockedPosition='')=><PlayerFilters compact value={playerFilters} onChange={value=>{setPlayerFilters(value);setVisibleCount(30);}} teams={[...new Set(myPlayers.map(c=>c.team))].sort()} lockedPosition={lockedPosition}/>;

      const changeMenu = (menu) => { if(manager.pendingSkillChange||manager.pendingCombination){showToast('진행 중인 결과 선택을 먼저 완료해주세요.');return;} setCurrentMenu(menu); setVisibleCount(30);setPlayerFilters({...EMPTY_FILTERS}); };
      const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(''), 2500); };

      const handleLogin = async (e) => {
        e.preventDefault();
        if(entryBusy)return;
        setEntryBusy(true);
        try{
          let result;
          if(entryMode==='login'){
            result=await teamRequest('login',{id:teamCode,password});
          }else{
            let initial;
            const code=legacyCode.trim().toUpperCase();
            if(code){
              const raw=localStorage.getItem(`kbo_v20_${code}`) || (!localStorage.getItem(`kbo_v20_imported_${code}`) ? localStorage.getItem(`kbo_v18_${code}`) : null);
              if(!raw)throw Error('이 브라우저에서 해당 구단 코드의 저장 기록을 찾지 못했습니다.');
              try{initial=JSON.parse(raw);}catch{throw Error('기존 저장 기록을 읽을 수 없습니다.');}
              if(!Array.isArray(initial?.myPlayers)||!initial.currency)throw Error('기존 저장 기록을 읽을 수 없습니다.');
              initial={...initial,manager:initial.manager||{}};
            }else{
              if(!favTeam)throw Error('선호 구단을 선택해주세요.');
              const starter=createStarterSquad(favTeam,FULL_DATABASE);
              initial={favTeam,currency:{points:0,stars:0},mailbox:startingMail(),inventory:[],myPlayers:starter.players,lineup:starter.lineup,manager:starter.manager};
            }
            result=await teamRequest('register',{id:teamCode,password,data:initial});
          }
          account.current={key:result.accountKey,revision:result.revision,offset:result.offset};
          setTeamCode(result.id);
          setPassword('');
          const code=result.id;
          let data=result.data;
            setLastReward(data.lastReward || '');
            const priorRepairs=data.manager?.scouting?.repairedRegistrations||0;
            data=migrateScouting(migrateCoachStorage(data),FULL_DATABASE);
            const repairedRegistrations=(data.manager?.scouting?.repairedRegistrations||0)-priorRepairs;
            setManager(data.manager || {});
            // Upgrade older synthetic cards only when identity and season match real records.
            const remapped=(data.myPlayers||[]).flatMap(old=>{
              const candidates=FULL_DATABASE.filter(c=>old.playerId?c.id===old.id:(c.name===old.name&&c.year===old.year&&c.team===old.team));
              if(candidates.length!==1)return [];
              const real=candidates[0];const restored=migrateGrowth({...real,...old,...real,uniqueId:old.uniqueId,grade:old.grade||real.grade,cardType:old.cardType??real.cardType,signatureEra:old.signatureEra,gradeBonus:old.gradeBonus||0,ovr:overall({...real,upgrade:old.upgrade||0,growth:old.growth||{}}),upgrade:old.upgrade||0,growth:old.growth||{},training:old.training||0,xp:old.xp||0,condition:old.condition||0,fatigue:old.fatigue||0,skills:sanitizeSkills({...real,grade:old.grade||real.grade,skills:old.skills||real.skills}),level:old.level,growthVersion:old.growthVersion,enhancement:old.enhancement,limitBreaks:old.limitBreaks,transcendBreaks:old.transcendBreaks});return [restoreLegendAppearance({...restored,ovr:overall(restored)},old.legendAppearance,FULL_DATABASE)];
            });
            const realIds=Object.fromEntries(remapped.map(c=>[c.uniqueId,c]));
            data.myPlayers=remapped;
            data.lineup=Object.fromEntries(Object.entries(data.lineup||{}).map(([pos,c])=>{const real=c&&realIds[c.uniqueId];return [pos,real&&eligible(real,pos)?real:null];}));
            data.manager=migrateBattingBench(migratePitching({players:remapped,lineup:data.lineup,manager:data.manager})).manager;
            setFavTeam(data.favTeam || 'KIA'); setCurrency(data.currency || { points: 0, stars: 0 });
            setMailbox(normalizeUnclaimedMail(data.mailbox)); setInventory(data.inventory || []);
            if(!(data.manager?.basicRosterGranted || data.manager?.starterGift)) {
              const starter=createStarterSquad(data.favTeam||'KIA',FULL_DATABASE);
              const combined=[...remapped,...starter.players];
              setMyPlayers(combined);
              const complete=['CF','LF','RF','SS','2B','3B','1B','C','DH'].every(pos=>data.lineup?.[pos]);
              setLineup(complete?data.lineup:starter.lineup);
              setManager({...starter.manager,...data.manager,basicRosterGranted:true,starterGift:true,rosterCapacity:capacity(data.manager,combined.length),staff:data.manager?.staff?.starters?.length===5?data.manager.staff:starter.manager.staff});
            } else {
              setMyPlayers(remapped); setLineup(data.lineup || {});
              setManager({...data.manager,basicRosterGranted:true,rosterCapacity:capacity(data.manager,remapped.length)});
            }
            setIsLoggedIn(true); showToast(repairedRegistrations?`잘못 남은 레전드 재료 등록 ${repairedRegistrations}건을 복구했습니다. 선수와 성장은 유지됩니다.`:`[${code}] 구단을 불러왔습니다.`);
        }catch(error){showToast(error.message);}
        finally{setEntryBusy(false);}
      };

      function applyWalletOffset(offset){
        const previous=account.current.offset;
        account.current.offset=offset;
        const points=offset.points-previous.points,stars=offset.stars-previous.stars;
        if(points||stars)setCurrency(value=>({points:value.points+points,stars:value.stars+stars}));
      }

      useEffect(()=>{
        if(!isLoggedIn)return;
        const data={favTeam,currency,mailbox,inventory,myPlayers,lineup,lastReward,manager};
        const offset=account.current.offset;
        const save=async()=>{
          if(autosaveError.current)return;
          try{
            const result=await teamRequest('save',{data,offset,accountKey:account.current.key,revision:account.current.revision});
            account.current.revision=result.revision;
            applyWalletOffset(result.offset);
          }catch(error){
            autosaveError.current=error.message;
            showToast(error.message);
          }
        };
        saveQueue.current=saveQueue.current.then(save);
      },[isLoggedIn,favTeam,currency,mailbox,inventory,myPlayers,lineup,lastReward,manager]);

      const settingsAction=async(action,fields)=>{
        await saveQueue.current;
        if(autosaveError.current&&action!=='settings')throw Error(autosaveError.current);
        const result=await teamRequest(action,{...fields,accountKey:account.current.key});
        if(result.offset)applyWalletOffset(result.offset);
        if(result.id)setTeamCode(result.id);
        return result;
      };

      const handleLogout=async()=>{
        try{
          await saveQueue.current;
          await teamRequest('logout',{accountKey:account.current.key});
          window.location.reload();
        }catch(error){showToast(error.message);}
      };

      useEffect(() => {
        const ids=Object.fromEntries(myPlayers.map(c=>[c.uniqueId,c]));
        setLineup(prev=>{
          if(!Object.values(prev).some(c=>c&&ids[c.uniqueId]&&c!==ids[c.uniqueId]))return prev;
          return Object.fromEntries(Object.entries(prev).map(([pos,c])=>[pos,c?(ids[c.uniqueId]||null):null]));
        });
      },[myPlayers]);

      useEffect(()=>{
        if(!manager.staff)return;
        const first=myPlayers.find(c=>c.uniqueId===manager.staff.starters?.[0])||null;
        setLineup(prev=>prev.P===first?prev:{...prev,P:first});
      },[manager.staff,myPlayers]);

      const handleReset=()=>{
        if(autosaveError.current){showToast(autosaveError.current);return;}
        if(!confirm('이 계정의 게임 진행을 초기화하시겠습니까?'))return;
        const starter=createStarterSquad(favTeam,FULL_DATABASE);
        setCurrency({points:0,stars:0});setMailbox(startingMail());setInventory([]);
        setMyPlayers(starter.players);setLineup(starter.lineup);setManager(starter.manager);setLastReward('');
        setCurrentMenu('HOME');setSettingsModal(false);
      };

      const receiveAllMail = () => {
          if(mailbox.length === 0) { showToast('받을 우편이 없습니다.'); return; }
          const result=claimMail(mailbox,currency,inventory);
          setCurrency(result.currency);setInventory(result.inventory);setMailbox([]);showToast('우편 수령 완료! 포인트 복권은 보관함에서 사용하세요.');
      };

      const openPack = (item, targetTeam = null, count = 1, targetYear = null) => {
          if(manager.pendingSkillChange||manager.pendingCombination)return;
          const requested=Math.min(count,inventory.filter(i=>i.packId===item.packId).length);
          count=acquisitionCount(myPlayers.length,rosterLimit,requested);
          if(count<1){showToast('선수 보유 한도입니다. 선수 정리 또는 보유함 확장 후 개봉해주세요.');return;}
          let pool = [];
          const packFilteredDB = FULL_DATABASE.filter(p => !p.legendKind&&p.grade !== 'SIGNATURE');

          switch(item.packId) {
              case YEAR_PACK.id: pool = yearPackPool(packFilteredDB,targetYear); break;
              case 'award_only': pool = packFilteredDB.filter(p=>p.awards.length>0); break;
              case 'high_friendship': pool = packFilteredDB.filter(p => ['RARE', 'SPECIAL', 'HERO'].includes(p.grade)); break;
              case 'normal_all': pool = packFilteredDB.filter(p => ['NORMAL', 'RARE', 'SPECIAL'].includes(p.grade)); break;
              case 'normal_batter': pool = packFilteredDB.filter(p => ['NORMAL', 'RARE', 'SPECIAL'].includes(p.grade) && p.pos !== 'P'); break;
              case 'normal_pitcher': pool = packFilteredDB.filter(p => ['NORMAL', 'RARE', 'SPECIAL'].includes(p.grade) && p.pos === 'P'); break;
              case 'mileage': pool = packFilteredDB.filter(p => ['HERO', 'PLATINUM', 'LEGEND'].includes(p.grade)); break;
              case 'team': pool = teamPackPool(packFilteredDB,targetTeam); break;
              case 'premium_team': pool = teamPackPool(packFilteredDB,targetTeam); break;
              default: pool = packFilteredDB;
          }
          if (pool.length === 0) { showToast('조건에 맞는 검증된 선수가 없습니다. 다른 팩이나 구단을 선택해주세요.'); return; }

          let currentInv = [...inventory];
          let openedCards = [];

          for(let i=0; i<count; i++) {
              const invIdx = currentInv.findIndex(inv => inv.packId === item.packId);
              if (invIdx < 0) break;
              currentInv.splice(invIdx, 1);

              const base=pool[Math.floor(Math.random() * pool.length)];
              const newCard=playableCard(base,packCardGrade(base));
              if(!newCard.skills) newCard.skills = generateSkills(newCard.pos === 'P' ? 'P' : 'B', newCard.grade);
              openedCards.push(newCard);
          }

          setInventory(currentInv);
          setMyPlayers(prev => [...openedCards, ...prev]);
          setPackResultMulti(openedCards);
          if(count<requested)showToast(`남은 공간만큼 ${openedCards.length}명 영입했습니다. 미개봉 팩은 보관함에 남습니다.`);

      };

      const buyPack = (packId, title, cost, type = 'point') => {
          if(manager.pendingSkillChange||manager.pendingCombination)return;
          if (type === 'point' && currency.points < cost) { showToast('포인트가 부족합니다!'); return; }
          if (type === 'star' && currency.stars < cost) { showToast('스타가 부족합니다!'); return; }
          if(type === 'point') setCurrency(prev => ({...prev, points: prev.points - cost}));
          if(type === 'star') setCurrency(prev => ({...prev, stars: prev.stars - cost}));
          setInventory(prev => [...prev, { id: Date.now(), name: title, packId }]);
          showToast(`${title} 구매 완료!`);
      }

      const expandRoster = () => {
        if(manager.pendingSkillChange||manager.pendingCombination)return;
        if(rosterLimit>=ROSTER_MAX){showToast(`최대 ${ROSTER_MAX}명까지 확장할 수 있습니다.`);return;}
        if(currency.stars<EXPAND_STARS){showToast('스타가 부족합니다.');return;}
        const next=Math.min(ROSTER_MAX,rosterLimit+ROSTER_STEP);
        setCurrency(prev=>({...prev,stars:prev.stars-EXPAND_STARS}));
        setManager(prev=>({...prev,rosterCapacity:next}));showToast(`보유 한도를 ${next}명으로 확장했습니다.`);
      };
      const releasePlayer = (card) => {
        if(protectedPlayers.has(card.uniqueId)){showToast('편성된 선수나 변경권 선택 중인 선수는 방출할 수 없습니다.');return;}
        if(!confirm(`${card.year} ${card.name} 선수를 방출하고 1,000 P를 받을까요?`))return;
        setMyPlayers(prev=>prev.filter(c=>c.uniqueId!==card.uniqueId));setCurrency(prev=>({...prev,points:prev.points+1000}));
        if(skillSelectedCard?.uniqueId===card.uniqueId)setSkillSelectedCard(null);
        setSelectedToCombine(prev=>prev.filter(c=>c.uniqueId!==card.uniqueId));setSpSelectedToCombine(prev=>prev.filter(c=>c.uniqueId!==card.uniqueId));
        showToast('선수 방출 완료 · 1,000 P');
      };
      const applySkills = (card,skills) => {
        const updated={...card,skills};
        setMyPlayers(prev=>prev.map(c=>c.uniqueId===card.uniqueId?updated:c));
        setSkillSelectedCard(updated);
      };
      const handleSkillChange = (type) => {
        if(manager.pendingSkillChange||manager.pendingCombination)return;
        const card=myPlayers.find(c=>c.uniqueId===skillSelectedCard?.uniqueId);
        if(!card){showToast('선수를 먼저 선택해주세요.');return;}
        if(type==='SELECT_PLATINUM'){try{const r=usePlatinumSelect({players:myPlayers,lineup,inventory,manager},card.uniqueId,selectedSkillIdx);setMyPlayers(r.state.players);setLineup(r.state.lineup);setInventory(r.state.inventory);setSkillSelectedCard(r.card);showToast('선변권 1장＋확정권 1장 사용 · 플래티넘 확정!');}catch(e){showToast(e.message);}return;}
        const ticket=TICKETS[type],index=inventory.findIndex(i=>i.packId===ticket);
        if(index<0){showToast('변경권이 부족합니다. 상점에서 구매해주세요.');return;}
        let next;try{next=changeSkills(card,type,selectedSkillIdx);}catch(e){showToast(e.message);return;}
        setInventory(prev=>{const i=prev.findIndex(x=>x.packId===ticket);return i<0?prev:prev.filter((_,idx)=>idx!==i);});
        if(type==='PREMIUM'){
          setManager(prev=>({...prev,pendingSkillChange:{cardId:card.uniqueId,before:sanitizeSkills(card),after:next,rulesVersion:4,legendRate:LEGEND_SKILL_RATE}}));
        }else{applySkills(card,next);showToast(type==='PROTECT'?'선택한 슬롯을 보호하고 나머지 능력을 교체했습니다.':'기존 능력을 교체하고 새 고유능력을 적용했습니다.');}
      };
      const resolvePremium = (keepOld) => {
        const pending=manager.pendingSkillChange;if(!pending)return;
        const card=myPlayers.find(c=>c.uniqueId===pending.cardId);
        if(card)applySkills(card,sanitizeSkills({...card,skills:keepOld?pending.before:pending.after}));
        setManager(prev=>({...prev,pendingSkillChange:null}));
        showToast(keepOld?'기존 고유능력 세트를 유지했습니다.':'신규 고유능력 세트를 적용했습니다.');
      };

      const getDailyReward = () => {
          const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Seoul' });
          if (lastReward === today) { showToast('오늘의 보상을 이미 받았습니다.'); return; }
          setLastReward(today);
          setMailbox(prev=>[...dailyMail(),...prev]);
          showToast(`일일 보상: 포인트 복권 ${REWARDS.dailyLotteries}장 + ${REWARDS.dailyStars} S를 우편함으로 보냈습니다.`);

      };

      const openInventoryGroup = (grp,count) => {
        if(manager.pendingSkillChange||manager.pendingCombination)return;
        if(GRADE_TICKETS[grp.packId]){setManager(m=>({...m,requestedGradeTicket:grp.packId}));setIsModalOpen(false);changeMenu('GRADE_UP');return;}
        if(grp.packId===ERA_COACH_VOUCHER){setIsModalOpen(false);changeMenu('ERA_SIGNATURE');return;}
        if(['legend_scout_ticket',LEGEND_SELECT_SCOUT.id].includes(grp.packId)){setIsModalOpen(false);changeMenu('LEGEND_SCOUT');return;}
        if(grp.packId==='transcend_ticket'){setIsModalOpen(false);changeMenu('TRANSCEND');return;}
        if(LEGEND_CHANGES[grp.packId]){setIsModalOpen(false);changeMenu('LEGEND_CUSTOM');return;}
        if(grp.packId==='coach_material'){setIsModalOpen(false);changeMenu('COACHES');return;}
        if(SELECT_COACH_PACKS[grp.packId]){
          setCoachPackSelection({packId:grp.packId,count:Math.min(count,grp.count)});
          return;
        }
        if(grp.packId==='coach_pack'){try{const result=openCoachPacks({players:myPlayers,currency,inventory,manager,lineup},Math.min(count,grp.count));setInventory(result.state.inventory);setManager(result.state.manager);setCoachResults(result.coaches);setIsModalOpen(false);}catch(e){showToast(e.message);}return;}
        if(['limit_break_ticket','legend_wild_material','signature_wild_material','signature_contract'].includes(grp.packId)){setIsModalOpen(false);changeMenu(grp.packId==='limit_break_ticket'?'LIMIT':grp.packId==='legend_wild_material'?'LEGEND_SCOUT':'SIGNATURE_AWAKEN');return;}
        if(grp.packId===PLATINUM_GUARANTEE.id){setIsModalOpen(false);changeMenu('SKILL');return;}
        if(grp.packId?.includes('skill_ticket')){showToast('스킬변경권은 팀 관리 > 고유능력 변경에서 사용하세요.');return;}
        const amount=Math.min(count,grp.count);
        if(grp.packId==='point_lottery'){
          const result=openLotteries(inventory,amount);
          if(!result.count){showToast('보유한 포인트 복권이 없습니다.');return;}
          setInventory(result.inventory);setCurrency(prev=>({...prev,points:prev.points+result.points}));
          setIsModalOpen(false);setLotteryResult(result);return;
        }
        const item={id:grp.ids[0],packId:grp.packId};
        if(grp.packId===YEAR_PACK.id){setSelectedPackYear('');setYearSelectModal({item,count:amount});}
        else if(['team','premium_team'].includes(grp.packId))setTeamSelectModal({isOpen:true,item,count:amount});
        else {setIsModalOpen(false);openPack(item,null,amount);}
      };
      const leagueState=()=>({players:myPlayers,currency,inventory,mailbox,manager,lineup});
      const commitLeague=next=>{setManager(next.manager);setMailbox(next.mailbox);setInventory(next.inventory);};
      const receiveLeagueReward=(kind,year,context)=>{try{
        const club=leagueClub(favTeam);let next;
        if(kind==='GAME')next=recordLeagueGame(leagueState(),context.season,context.result,club);
        else if(kind==='SERIES')next=simulateLeagueSeries(leagueState(),club,FULL_DATABASE,5);
        else if(kind==='SEASON_END')next=finishLeagueSeason(leagueState(),context.season,club);
        else if(kind==='NEXT_SEASON')next=advanceLeagueSeason(leagueState(),club);
        else return;
        commitLeague(next);if(kind==='SERIES')setMyPlayers(next.players);showToast(kind==='SERIES'?`${next.summary.count}경기 진행 · 리그 코인 +${next.summary.tokens} · 보상은 우편함으로!`:kind==='GAME'?`경기 보상은 우편함으로! 리그 코인 +${next.summary.tokens}${next.summary.streak>1?` · ${next.summary.streak}연승`:''}`:kind==='SEASON_END'?'시즌 완주 보상을 우편함으로 보냈습니다.':'달성 보상을 정산하고 다음 시즌을 시작했습니다.');return next;
      }catch(e){showToast(e.message);}};
      const receiveLeagueGoal=id=>{try{commitLeague(claimLeagueGoal(leagueState(),id,leagueClub(favTeam)));showToast('목표 달성! 아이템은 우편함, 리그 코인은 즉시 지급했습니다.');}catch(e){showToast(e.message);}};
      const purchaseLeagueSupply=id=>{try{commitLeague(buyLeagueSupply(leagueState(),id));showToast('리그 상점 아이템을 보관함에 지급했습니다.');}catch(e){showToast(e.message);}};

      const renderPlayerCard = (p, isPlaced = false, onClick = null) => (
        <div key={p.uniqueId} className="classic-card-tile">
          <PlayerCard card={p} selected={isPlaced} onClick={onClick}/>
          <button className="card-detail-action" onClick={()=>setDetailCard(p)}>선수 상세</button>
        </div>
      );
      const BigResultCard = ({p}) => <PlayerCard card={p} large/>;

      const renderSkillScreen = () => {
          const normalTicketCount = inventory.filter(i => i.packId === 'skill_ticket').length;
          const premiumTicketCount = inventory.filter(i => i.packId === 'premium_skill_ticket').length;
          const protectTicketCount = inventory.filter(i => i.packId === 'protect_skill_ticket').length;
          const selectTicketCount = inventory.filter(i => i.packId === 'select_skill_ticket').length;

          const handleSkillUpgrade = (idx, e) => {
              e.stopPropagation();
              if(manager.pendingSkillChange||manager.pendingCombination)return;
              if(!skillSelectedCard) return;
              const s = skillSelectedCard.skills[idx];
              if(s.level === 'S') { showToast('이미 최대 레벨(S)입니다.'); return; }
              if(currency.points < 5000) { showToast('강화 비용이 부족합니다 (5,000 P)'); return; }

              setCurrency(prev => ({...prev, points: prev.points - 5000}));
              const newSkills = [...skillSelectedCard.skills];
              newSkills[idx] = { ...s, level: SKILL_LEVEL_UP[s.level] };

              const updatedCard = { ...skillSelectedCard, skills: newSkills };
              setMyPlayers(prev => prev.map(p => p.uniqueId === skillSelectedCard.uniqueId ? updatedCard : p));
              setLineup(prev => { const next = {...prev}; for(let key in next) { if(next[key]?.uniqueId === skillSelectedCard.uniqueId) next[key] = updatedCard; } return next; });

              setSkillSelectedCard(updatedCard);
              showToast(`스킬 [${s.name}] ${s.level} ➔ ${SKILL_LEVEL_UP[s.level]} 등급 강화 완료!`);

          };

          return (
              <div className="flex flex-col lg:flex-row h-[75vh] gap-6">
                  <div className="flex-1 com2us-panel p-8 flex flex-col items-center overflow-y-auto custom-scrollbar rounded-lg relative">
                      <h2 className="text-4xl font-black mb-8 border-b-2 border-gray-600 pb-4 text-purple-400 w-full text-center">고유능력 변경 및 강화</h2><p className="muted">효과 입력은 이 코덱스 대화에서 5개씩 진행합니다. 확정한 핵심타자·위압감·베테랑·대포군단·타격의 달인은 실제 경기에 적용됩니다. 다른 능력은 입력 대기 중입니다.</p><a className="back-link" href="/skill-effects-template.csv" download>고유능력 효과 입력표 내려받기 (CSV)</a>
                      {!skillSelectedCard ? <div className="text-gray-500 font-bold text-xl text-center mt-10">우측에서 선수를 선택하세요.</div> : (
                          <div className="flex flex-col items-center w-full max-w-md">
                              <div className="w-full mb-6">{renderPlayerCard(skillSelectedCard)}</div>

                              <div className="w-full bg-gray-900 border border-gray-600 p-4 mb-6 rounded shadow-inner">
                                  <h3 className="font-black text-xl mb-4 text-center text-gray-300">보유 스킬 <span className="text-xs text-red-400 ml-2">(변경할 슬롯을 클릭하세요)</span></h3>
                                  <div className="space-y-3">
                                      {skillSelectedCard.skills && skillSelectedCard.skills.length > 0 ? (
                                          skillSelectedCard.skills.map((s, idx) => (
                                              <div key={idx} role="button" data-skill-grade={s.grade} tabIndex={0} aria-label={`고유능력 ${idx+1}번 슬롯`} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();setSelectedSkillIdx(idx);}}} onClick={() => setSelectedSkillIdx(idx)}
                                                   className={`cursor-pointer border-2 p-3 font-black flex flex-wrap gap-3 justify-between items-center rounded transition-all
                                                   ${selectedSkillIdx === idx ? 'ring-4 ring-yellow-400 scale-105 shadow-[0_0_10px_#facc15]' : 'hover:border-gray-400'}
                                                   ${GRADE_CONFIG[s.grade].bg} ${GRADE_CONFIG[s.grade].border} ${GRADE_CONFIG[s.grade].text}`}>
                                                  <div className="flex flex-wrap min-w-0 items-center gap-2 flex-1">
                                                      <span className={`bg-black/70 px-2 py-0.5 text-sm rounded border border-gray-400 skill-level-${s.level}`}>{s.level}</span>
                                                      <span className="text-lg drop-shadow-md">{s.name}</span><p className="text-sm basis-full">{skillEffectDescription(s,skillSelectedCard.pos)}</p>
                                                  </div>
                                                  <div className="flex items-center gap-3">
                                                      <span className="text-xs bg-black/40 px-2 py-1 uppercase rounded border border-current">{s.grade}</span>
                                                      {s.level !== 'S' ? (
                                                          <button onClick={(e) => handleSkillUpgrade(idx, e)} className="bg-yellow-500 hover:bg-yellow-400 text-black px-2 py-1 text-xs font-black rounded border border-yellow-200">강화(5천)</button>
                                                      ) : (
                                                          <span className="text-xs text-yellow-300 font-bold px-1">MAX</span>
                                                      )}
                                                  </div>
                                              </div>
                                          ))
                                      ) : (
                                          <div className="text-center text-gray-500 font-bold">보유 스킬이 없습니다.</div>
                                      )}
                                  </div>
                              </div>

                              {skillSelectedCard.grade==='LEGEND'&&<section className="legend-skill-help" aria-label="레전드 고유능력 획득 안내"><b>고스변 · 레전드 고유능력 최대 3개</b><p>일반·선택·보호 변경권: 노멀 30% / 히어로 40% / 플래티넘 30%. 플래티넘 미만 선수는 최대 히어로입니다. 선택 변경은 직전 능력을 제외하고 세 칸에 같은 능력이 중복되지 않습니다.</p><p>세 슬롯 각각 레전드 {Math.round(LEGEND_SKILL_RATE*100)}%입니다. 1번 슬롯은 레전드가 아니면 플래티넘을 보장하고, 2·3번은 레전드가 아니면 일반·히어로·플래티넘 중 추첨합니다.</p><p>레전드 3개 확률은 약 {(LEGEND_SKILL_RATE**3*100).toFixed(2)}%입니다. 플래티넘은 노란색, 레전드는 보라색입니다.</p><details><summary>레전드 능력 목록 확인</summary><p>{SKILL_DB[skillSelectedCard.pos==='P'?'P':'B'].LEGEND.join(' · ')}</p></details></section>}
                              <p className="muted">일반·선택·보호 변경권은 새로 뽑는 능력이 최대 플래티넘입니다. 고스변은 레전드 선수에 한해 세 슬롯 모두 레전드 능력이 나올 수 있습니다. 다른 선수는 레전드 능력이 나오지 않습니다. 기존/신규 전체 세트 중 하나를 선택하세요.</p><button className="com2us-button" disabled={!['PLATINUM','SIGNATURE','LEGEND'].includes(skillSelectedCard.grade)} onClick={()=>handleSkillChange('SELECT_PLATINUM')}>선변권＋플래티넘 확정권 · 선택 슬롯 변경<br/><small>각 1장 소모 · 확정권 {inventory.filter(i=>i.packId===PLATINUM_GUARANTEE.id).length}장 · 레전드 능력은 나오지 않음</small></button><div className="grid grid-cols-2 gap-3 w-full">
                                  <button onClick={() => handleSkillChange('NORMAL_TICKET')} className="bg-gray-700 border border-gray-500 py-3 font-black text-white hover:bg-gray-600 rounded">
                                      일반 스변 (전체 변경)<br/><span className="text-xs text-yellow-400 font-normal">보유: {normalTicketCount}장</span>
                                  </button>
                                  <button disabled={!['PLATINUM','SIGNATURE','LEGEND'].includes(skillSelectedCard.grade)} title="플래티넘 이상 선수 전용 · 1번 슬롯 플래티넘 이상 확정" onClick={() => handleSkillChange('PREMIUM')} className="com2us-button py-3 font-black rounded">
                                      {skillSelectedCard.grade==='LEGEND'?`고급 스변 · 슬롯별 레전드 ${Math.round(LEGEND_SKILL_RATE*100)}% · 최대 3개`:'고급 스변 (1번 슬롯 플래티넘 이상 확정)'}<br/><span className="text-xs text-yellow-300 font-normal">보유: {premiumTicketCount}장</span>
                                  </button>
                                  <button onClick={() => handleSkillChange('PROTECT')} className="bg-green-700 border border-green-500 py-3 font-black text-white hover:bg-green-600 rounded">
                                      보변권 (선택 슬롯 보호)<br/><span className="text-xs text-yellow-300 font-normal">보유: {protectTicketCount}장</span>
                                  </button>
                                  <button onClick={() => handleSkillChange('SELECT')} className="bg-purple-700 border border-purple-500 py-3 font-black text-white hover:bg-purple-600 rounded">
                                      선변권 (선택 슬롯 변경)<br/><span className="text-xs text-yellow-300 font-normal">보유: {selectTicketCount}장</span>
                                  </button>
                              </div>
                          </div>
                      )}
                  </div>
                  <div className="w-full lg:w-[400px] com2us-panel p-4 flex flex-col h-full rounded-lg">
                      <h3 className="font-black text-xl mb-3 border-b-2 border-gray-600 pb-2 text-blue-300">보유 명단 ({filteredOwned.length})</h3>{filterControls()}
                      <div className="classic-card-list flex-1 overflow-y-auto custom-scrollbar pr-2 pb-10">
                          {filteredOwned.slice(0, visibleCount).map(p => renderPlayerCard(p, skillSelectedCard?.uniqueId === p.uniqueId, () => {
                              setSkillSelectedCard(p);
                              setSelectedSkillIdx(null); // 카드 바뀔 때만 슬롯 초기화
                          }))}
                          {filteredOwned.length > visibleCount && ( <button onClick={() => setVisibleCount(v => v + 30)} className="w-full bg-gray-800 border border-gray-600 text-gray-300 py-3 mt-4 font-black">▼ 더보기</button> )}
                      </div>
                  </div>
              </div>
          );
      };

      const progressionState={players:myPlayers,currency,inventory,lineup,manager};
      const commitProgression=next=>{setMyPlayers(next.players);setCurrency(next.currency);setInventory(next.inventory);setManager(next.manager);if(next.lineup)setLineup(next.lineup);};
      const supportTestResources=()=>{try{commitProgression(grantTestResources(progressionState));showToast('시험용 지원 완료! 포인트·스타 999,999,999, 변경권·돌파권·계약서·만능 재료 각 999장으로 충전했습니다.');}catch(e){showToast(e.message);}};

      const groupedInventory = useMemo(() => {
          const map = {};
          inventory.filter(i=>i.packId!=='coach_material').forEach(item => {
              const key=item.packId==='coach_material'?item.packId+'_'+item.coachId:item.packId;
              if(!map[key]) map[key] = { ...item, count: 0, ids: [] };
              map[key].count++; map[key].ids.push(item.id);
          });
          return Object.values(map);
      }, [inventory]);

      if (!isLoggedIn) return (
        <main className="club-entry">
          <section className="entry-panel">
            <div className="retro-label">EST. 1982 · BASEBALL CLUB MANAGER</div>
            <div className="entry-ball" aria-hidden="true">⚾</div>
            <h1>KBO <span>올스타 매니저</span></h1>
            <p className="entry-sub">그때의 야구, 나만의 드림팀.</p>
            <div className="flex justify-center gap-4">
              <button type="button" disabled={entryBusy} aria-pressed={entryMode==='login'} onClick={()=>{setEntryMode('login');setPassword('');}}>로그인</button>
              <button type="button" disabled={entryBusy} aria-pressed={entryMode==='register'} onClick={()=>{setEntryMode('register');setPassword('');}}>팀 만들기</button>
            </div>
            <form onSubmit={handleLogin}>
              <label htmlFor="club-code">아이디</label>
              <input id="club-code" value={teamCode} onChange={e=>setTeamCode(e.target.value)} minLength={2} maxLength={24} required autoComplete="username"/>
              <label htmlFor="club-password">비밀번호</label>
              <input id="club-password" type="password" value={password} onChange={e=>setPassword(e.target.value)} minLength={8} maxLength={128} required autoComplete={entryMode==='register'?'new-password':'current-password'}/>
              {entryMode==='register'&&<>
                <label htmlFor="favorite-team">선호 구단</label>
                <select id="favorite-team" value={favTeam} onChange={e=>setFavTeam(e.target.value)} required={!legacyCode.trim()}>
                  <option value="">구단을 선택하세요</option>
                  {TEAMS.map(t=><option key={t} value={t}>{t}</option>)}
                </select>
                <label htmlFor="legacy-code">기존 구단 코드 <small>이 브라우저의 진행을 가져올 때만 입력</small></label>
                <input id="legacy-code" value={legacyCode} onChange={e=>setLegacyCode(e.target.value)} maxLength={24} autoComplete="off"/>
              </>}
              <button className="com2us-button entry-submit" type="submit" disabled={entryBusy}>{entryBusy?'처리 중…':entryMode==='register'?'팀 만들기':'로그인'}</button>
            </form>
            {toast && <p role="status" className="entry-message">{toast}</p>}
          </section>
        </main>
      );

      return (
          <PlayerPreferencesProvider lockedIds={manager.lockedPlayerIds} favoriteIds={manager.favoritePlayerIds}><div className={`min-h-screen bg-slate-900 flex flex-col ${currentMenu==='LINEUP'?'lineup-mode':''}`}>
              {toast && ( <div role="status" className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-black/90 text-white px-6 py-3 rounded border border-gray-500 font-black shadow-2xl animate-bounce">{toast}</div> )}

              <div inert={!!(manager.pendingCombination||manager.pendingSkillChange)}>
              <header className="com2us-panel p-4 flex justify-between items-center sticky top-0 z-40 rounded-b-lg mb-4 mx-2 mt-2">
                  <div className="flex items-center gap-4">
                      <button onClick={() => changeMenu('HOME')} className="font-black text-2xl text-blue-400 hover:text-blue-300 drop-shadow-md">◀ 홈</button>
                      <div className="flex flex-wrap gap-3 ml-4">
                          <span className="bg-black/60 border border-gray-500 px-4 py-1.5 font-black rounded-full text-gray-200"><span className="text-blue-400 mr-1 text-lg">P</span> {currency.points.toLocaleString()}</span>
                          <span className="bg-black/60 border border-gray-500 px-4 py-1.5 font-black rounded-full text-gray-200"><span className="text-yellow-400 mr-1 text-lg">★</span> {currency.stars.toLocaleString()}</span>
                      </div>
                  </div>
                  <div className="flex items-center gap-3">
                      <button onClick={() => { setIsModalOpen(true); setModalTab('MAILBOX'); }} className="relative bg-gray-800 border border-gray-500 px-4 py-2 font-black hover:bg-gray-700 rounded text-gray-300">
                          우편함 {mailbox.length > 0 && <span className="absolute -top-3 -right-3 bg-red-600 text-white w-6 h-6 flex items-center justify-center rounded-full text-sm border-2 border-white animate-pulse">{mailbox.length}</span>}
                      </button>
                      <button onClick={() => { setIsModalOpen(true); setModalTab('INVENTORY'); }} className="bg-gray-800 border border-gray-500 px-4 py-2 font-black hover:bg-gray-700 rounded text-gray-300">보관함</button>
                      <button onClick={() => setSettingsModal(true)} className="bg-gray-800 border border-gray-500 px-3 py-2 font-black hover:bg-gray-700 rounded">⚙️</button>
                  </div>
              </header>

              <main className="flex-1 max-w-7xl w-full mx-auto p-4">
                <div className="club-strip"><span>⚾ {favTeam} · {teamCode.toUpperCase()} 구단</span><span>보유 선수 {myPlayers.length} / {rosterLimit}명 · 자동 저장</span></div>
                <section className="test-resource-panel" aria-label="시험용 재화 지원"><div><b>TEST · 무제한 재화 지원</b><p>포인트·스타 각 999,999,999 / 변경권·돌파권·계약서·만능 재료 각 999장 / 선수팩 각 100장. 이 구단에 저장되며 언제든 다시 충전할 수 있습니다.</p>{manager.testResourcesUsed&&<small>시험용 지원을 사용한 구단입니다.</small>}</div><button className="com2us-button" onClick={supportTestResources}>시험용 재화 무한 지원</button></section>
                {currentMenu !== 'HOME' && <button className="back-link" onClick={() => changeMenu('TEAM_MANAGE')}>팀 관리 메뉴</button>}
                  {currentMenu === 'HOME' && (
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 h-full min-h-[60vh]">
                          <button onClick={() => changeMenu('TEAM_MANAGE')} className="com2us-panel flex flex-col items-center justify-center shadow-2xl hover:-translate-y-2 transition-transform p-10 rounded-xl">
                              <h2 className="text-4xl font-black text-blue-300 drop-shadow-md">팀 관리</h2><p className="mt-4 font-bold text-gray-400">라인업, 스카우트, 강화, 스킬</p>
                          </button>
                          <button onClick={() => changeMenu('SHOP')} className="com2us-panel flex flex-col items-center justify-center shadow-2xl hover:-translate-y-2 transition-transform p-10 rounded-xl">
                              <h2 className="text-4xl font-black text-red-400 drop-shadow-md">상점</h2><p className="mt-4 font-bold text-gray-400">선수팩 · 영입 · 강화 아이템</p>
                          </button>
                          <button onClick={() => changeMenu('LEAGUE')} className="com2us-panel flex flex-col items-center justify-center shadow-2xl hover:-translate-y-2 transition-transform p-10 rounded-xl">
                              <h2 className="text-4xl font-black text-green-400 drop-shadow-md">리그 모드</h2><p className="mt-4 font-bold text-gray-400">144경기 · 개인 기록 · 포스트시즌</p>
                          </button>

                          <button onClick={()=>changeMenu('ARCHIVE')} className="com2us-panel p-8 rounded-xl font-black text-2xl text-yellow-200 md:col-span-3">선수 도감 · 타순 · 덱 효과 · 시즌 리그 <span className="text-sm">실제 선수 {catalogMeta.uniquePlayers.toLocaleString()}명 / 사진 수록</span></button>
                          <button onClick={getDailyReward} className="md:col-span-3 bg-gradient-to-r from-yellow-600 to-yellow-400 text-black border-2 border-yellow-200 flex flex-col items-center justify-center shadow-xl hover:-translate-y-1 p-6 rounded-xl font-black text-2xl">
                              🎁 일일 출석 보상 · 복권 3장 + 30 S (우편함)
                          </button>
                      </div>
                  )}

                  {currentMenu === 'TEAM_MANAGE' && (
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 h-full min-h-[60vh]">
                          <button onClick={() => changeMenu('LINEUP')} className="com2us-panel aspect-video flex flex-col items-center justify-center shadow-lg hover:-translate-y-1 rounded-lg"><h2 className="text-3xl font-black text-white">라인업 관리</h2></button>
                          <button onClick={()=>changeMenu('RESERVE')} className="com2us-panel aspect-video p-5 rounded-lg"><h2 className="text-3xl font-black text-blue-300">2군 보관함</h2><p>선수 카드 보관 · {(manager.reservePlayers||[]).length}장</p></button>
                          <button onClick={()=>changeMenu('ROSTER')} className="com2us-panel aspect-video flex flex-col items-center justify-center rounded-lg"><h2 className="text-3xl font-black text-yellow-200">선수 보유함 · 확장/방출</h2><p>{myPlayers.length} / {rosterLimit}명</p></button>
                          <button onClick={()=>changeMenu('GRADE_UP')} className="com2us-panel aspect-video p-5 rounded-lg"><h2 className="text-3xl font-black text-yellow-300">등급상승</h2><p>하급 · 중급 · 일반 등상권</p></button><button onClick={()=>changeMenu('ERA_EXCHANGE')} className="com2us-panel aspect-video p-5 rounded-lg"><h2 className="text-3xl font-black text-amber-300">연대 시그니처 교환소</h2><p>카드 1장 → 20,000스타</p></button><button onClick={()=>changeMenu('ERA_SIGNATURE')} className="com2us-panel aspect-video p-5 rounded-lg"><h2 className="text-3xl font-black text-amber-300">연대 시그니처 각성</h2><p>같은 연대 시그 5장 + 코치 5칸</p></button><button onClick={() => changeMenu('TRAIN')} className="com2us-panel aspect-video flex flex-col items-center justify-center shadow-lg hover:-translate-y-1 rounded-lg"><h2 className="text-3xl font-black text-green-400">선수 강화</h2></button>
                          <button onClick={() => changeMenu('TRANSCEND')} className="com2us-panel aspect-video p-5 rounded-lg"><h2 className="text-3xl font-black text-purple-300">초월돌파</h2><p>초월돌파권 · 레벨 상한 20 → 30</p></button>
                          <button onClick={() => changeMenu('LIMIT')} className="com2us-panel aspect-video p-5 rounded-lg"><h2 className="text-3xl font-black text-amber-300">한계돌파</h2><p>같은 카드 또는 돌파권 · 레벨 상한 10 → 20</p></button>
                          <button onClick={() => changeMenu('COMBINE')} className="com2us-panel aspect-video p-5 rounded-lg"><h2 className="text-3xl font-black text-orange-300">선수 조합</h2><p>3~5장 조합 · 7장 뒤집기</p></button>
                          <button onClick={() => changeMenu('COACHES')} className="com2us-panel aspect-video p-5 rounded-lg"><h2 className="text-3xl font-black text-cyan-300">코치 편성</h2><p>전용 코치 목록 · M/HD/HC/PC/DC/BC</p></button>
                          <button onClick={() => changeMenu('SKILL')} className="com2us-panel aspect-video flex flex-col items-center justify-center shadow-lg hover:-translate-y-1 rounded-lg"><h2 className="text-3xl font-black text-purple-400">고유능력 변경</h2></button>

                          <button onClick={() => changeMenu('LEGEND_SCOUT')} className="com2us-panel aspect-video flex flex-col items-center justify-center shadow-lg hover:-translate-y-1 rounded-lg border-purple-500"><h2 className="text-3xl font-black text-purple-300">레전드 스카우트</h2><p className="text-sm mt-2 text-gray-400">후보 탐색 → 지정 재료 등록 → 영입</p></button>
                          <button onClick={() => changeMenu('SIGNATURE_AWAKEN')} className="com2us-panel aspect-video flex flex-col items-center justify-center shadow-lg hover:-translate-y-1 rounded-lg border-blue-400"><h2 className="text-3xl font-black text-blue-300">시그니처 스카우트</h2><p className="text-sm mt-2 text-gray-400">플래티넘 · 95 이상 · 5장 또는 10장＋수상 카드 · 계약서</p></button>
                      </div>
                  )}

                  {currentMenu === 'LINEUP' && <section className="lineup-card-page"><header className="lineup-card-heading"><div><small>{favTeam} / TEAM LINEUP</small><h1>우리 팀 라인업</h1><p>타자 2장 선택 후 타순 교체 · 드래그 이동 · 이름 아래 화살표로 수비 변경</p></div><span>변경 내용 자동 저장</span></header><LineupControls state={progressionState} onCommit={commitProgression} showToast={showToast}/></section>}
                  {currentMenu === 'LEGEND_CUSTOM' && <LegendCustomizer state={progressionState} database={FULL_DATABASE} onCommit={commitProgression} showToast={showToast}/>}
                  {currentMenu === 'COACHES' && <LineupControls initialTab="COACH" state={progressionState} onCommit={commitProgression} showToast={showToast}/>}
                  {currentMenu === 'RESERVE' && <ReserveWorkshop state={progressionState} onCommit={commitProgression} showToast={showToast}/>}
                  {currentMenu === 'ROSTER' && <RosterManagement state={progressionState} onCommit={commitProgression} showToast={showToast} onExpand={expandRoster} rosterLimit={rosterLimit}/>}
                  {currentMenu==='ERA_EXCHANGE'&&<EraExchangeWorkshop state={progressionState} onCommit={commitProgression} showToast={showToast}/>}
                  {['GRADE_UP','ERA_SIGNATURE','TRAIN','LIMIT','TRANSCEND','COMBINE','LEGEND_SCOUT','SIGNATURE_AWAKEN'].includes(currentMenu) && <ProgressionWorkshop key={`${currentMenu}-${manager.requestedLegendId||''}`} mode={currentMenu} state={progressionState} database={FULL_DATABASE} onCommit={commitProgression} onNavigate={changeMenu} onGradeTarget={(id,kind,legendId)=>{setManager(m=>({...m,requestedGradeTarget:{id,kind},requestedGradeTicket:undefined,requestedLegendId:legendId}));changeMenu('GRADE_UP');}} onResult={card=>setPackResultMulti([card])} showToast={showToast}/>}
                  {currentMenu === 'SKILL' && renderSkillScreen()}

                  {currentMenu === 'SHOP' && (
                      <div className="com2us-panel p-8 text-center rounded-xl">
                          <div className="flex justify-between items-center mb-8 border-b-2 border-gray-600 pb-4">
                              <h2 className="text-4xl font-black text-red-400">상점</h2>
                              <p className="text-sm text-yellow-200">스타는 출석·우승 보상으로 획득합니다.</p>
                          </div>

                          <section className="league-store" aria-label="리그 코인 상점">
                            <h3>리그 코인 상점 · 보유 {manager.leagueTokens||0}코인</h3>
                            {[...new Set(LEAGUE_SHOP.map(item=>item.category))].map(category=><div key={category}>
                              <h4>{category}</h4>
                              <div className="league-shop-grid">
                                {LEAGUE_SHOP.filter(item=>item.category===category).map(item=><button key={item.id} disabled={(manager.leagueTokens||0)<item.cost} onClick={()=>purchaseLeagueSupply(item.id)}>
                                  <b>{item.name}</b><span>{item.cost.toLocaleString()} 코인</span>
                                </button>)}
                              </div>
                            </div>)}
                          </section>
                          <section className="star-shop">{Object.entries(SELECT_COACH_PACKS).map(([id,pack])=><button key={id} className="com2us-button" onClick={()=>buyPack(id,pack.name,pack.stars,'star')}>{pack.name} · {pack.stars} S</button>)}<button className="com2us-button" onClick={()=>buyPack('signature_contract','시그니처 각성 계약서',800,'star')}>시그니처 각성 계약서 · 800 S</button><button className="com2us-button" onClick={()=>buyPack(YEAR_PACK.id,YEAR_PACK.name,YEAR_PACK.stars,'star')}>{YEAR_PACK.name} · 스페셜~플래티넘 · {YEAR_PACK.stars} S</button>{Object.entries(LEGEND_CHANGES).map(([id,r])=><button key={id} className="com2us-button" onClick={()=>buyPack(id,r.name,r.stars,'star')}>{r.name} · {r.stars.toLocaleString()} S</button>)}<button className="com2us-button" onClick={()=>changeMenu('LEGEND_CUSTOM')}>레전드 사진·팀 변경 ↗</button><button className="com2us-button" onClick={()=>buyPack(LEGEND_SELECT_SCOUT.id,LEGEND_SELECT_SCOUT.name,LEGEND_SELECT_SCOUT.stars,'star')}>레전드 선수 지정 스카우트권 · {LEGEND_SELECT_SCOUT.stars.toLocaleString()} S</button><button className="com2us-button" onClick={()=>buyPack(PLATINUM_GUARANTEE.id,PLATINUM_GUARANTEE.name,PLATINUM_GUARANTEE.stars,'star')}>플래티넘 고유능력 확정권 · 300 S</button>{Object.entries(GRADE_TICKETS).map(([id,r])=><button key={id} className="com2us-button" onClick={()=>buyPack(id,r.name,r.stars,'star')}>{r.name} · {r.stars.toLocaleString()} S</button>)}<button className="com2us-button" onClick={()=>buyPack(ERA_COACH_VOUCHER,'연대 코치 재료권',ERA_COACH_PRICE,'star')}>연대 코치 재료권 · {ERA_COACH_PRICE} S</button><button className="com2us-button" onClick={()=>buyPack('transcend_ticket','초월돌파권',1000,'star')}>초월돌파권 · 1,000 S</button><button className="com2us-button" onClick={()=>buyPack('limit_break_ticket','한계돌파권',500,'star')}>한계돌파권 · 500 S</button><button className="com2us-button" onClick={()=>buyPack('legend_scout_ticket','레전드 스카우트권',20000,'star')}>레전드 스카우트권 · 20,000 S</button><button className="com2us-button" onClick={()=>buyPack('coach_pack','코치팩',50000,'point')}>코치팩 · 50,000 P</button><h3>★ 스타 상점 · 보유 {currency.stars.toLocaleString()} S</h3><div className="star-shop-grid"><button onClick={()=>buyPack('premium_team','스타 구단선택팩',1000,'star')}>구단선택팩 · 스페셜~플래티넘 · 1,000 S</button><button onClick={()=>buyPack('award_only','스타 수상자 전용팩',800,'star')}>수상자 전용팩 · 800 S</button><button onClick={()=>buyPack('premium_skill_ticket','고급 스킬변경권',500,'star')}>고급 스킬변경권 · 500 S</button><button onClick={()=>buyPack('select_skill_ticket','스킬 선택변경권',700,'star')}>스킬 선택변경권 · 700 S</button><button onClick={()=>buyPack('protect_skill_ticket','스킬 보호변경권',700,'star')}>스킬 보호변경권 · 700 S</button><button onClick={expandRoster} disabled={rosterLimit>=ROSTER_MAX}>선수 보유함 +20칸 · 500 S</button><button onClick={()=>changeMenu('SIGNATURE_AWAKEN')}>시그니처 각성 ↗</button><button onClick={()=>changeMenu('LEGEND_SCOUT')}>레전드 후보 탐색 ↗</button></div></section>
                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                              <button onClick={()=>buyPack('award_only','수상자 전용팩',25000,'point')} className="com2us-button p-4 font-black text-lg rounded">수상자 전용팩<br/><small>검증된 골글 · MVP · 올스타 · 최대 플래티넘 · 25,000 P</small></button>
                              <button onClick={()=>buyPack('normal_all', '일반 선수팩', 3000, 'point')} className="bg-gray-800 border border-gray-600 p-4 font-black text-lg hover:bg-gray-700 rounded shadow-lg text-white">일반 선수팩<br/><span className="text-sm text-blue-300">3,000 P</span></button>
                              <button onClick={()=>buyPack('normal_batter', '일반 타자팩', 5000, 'point')} className="bg-gray-800 border border-gray-600 p-4 font-black text-lg hover:bg-gray-700 rounded shadow-lg text-white">일반 타자팩<br/><span className="text-sm text-blue-300">5,000 P</span></button>
                              <button onClick={()=>buyPack('normal_pitcher', '일반 투수팩', 5000, 'point')} className="bg-gray-800 border border-gray-600 p-4 font-black text-lg hover:bg-gray-700 rounded shadow-lg text-white">일반 투수팩<br/><span className="text-sm text-blue-300">5,000 P</span></button>
                              <button onClick={()=>buyPack('premium_team', '구단선택팩', 10000, 'point')} className="bg-blue-900 border border-blue-500 p-4 font-black text-lg hover:bg-blue-800 rounded shadow-lg text-white">구단선택팩 · 스페셜~플래티넘<br/><span className="text-sm text-yellow-400">10,000 P</span></button>

                              <button onClick={()=>buyPack('skill_ticket', '스킬변경권', 30000, 'point')} className="bg-gray-700 border border-gray-500 p-4 font-black text-lg hover:bg-gray-600 rounded shadow-lg text-white">스킬변경권<br/><span className="text-sm text-blue-300">30,000 P</span></button>
                              <button onClick={()=>buyPack('premium_skill_ticket', '고스변권', 50000, 'point')} className="com2us-button p-4 font-black text-lg rounded shadow-lg text-white">고스변권<br/><span className="text-sm text-yellow-300">50,000 P</span></button>
                              <button onClick={()=>buyPack('protect_skill_ticket', '보변권', 60000, 'point')} className="bg-green-800 border border-green-500 p-4 font-black text-lg hover:bg-green-700 rounded shadow-lg text-white">보변권<br/><span className="text-sm text-blue-300">60,000 P</span></button>
                              <button onClick={()=>buyPack('select_skill_ticket', '선변권', 70000, 'point')} className="bg-purple-800 border border-purple-500 p-4 font-black text-lg hover:bg-purple-700 rounded shadow-lg text-white">선변권<br/><span className="text-sm text-blue-300">70,000 P</span></button>
                          </div>
                      </div>
                  )}

                  {['LEAGUE','ARCHIVE'].includes(currentMenu) && <ManagerWorkbench initialTab={currentMenu==='LEAGUE'?'시즌 리그':'도감'} catalog={FULL_DATABASE} meta={catalogMeta} inventory={inventory} players={myPlayers} setPlayers={setMyPlayers} lineup={lineup} setLineup={setLineup} manager={manager} setManager={setManager} team={favTeam} showToast={showToast} onReward={receiveLeagueReward} onGoal={receiveLeagueGoal} onLeagueBuy={purchaseLeagueSupply}/>}

              </main>
              </div>
              <CombinationResult state={progressionState} onCommit={commitProgression} onNavigate={changeMenu} onGradeTarget={(id,kind,legendId)=>{setManager(m=>({...m,requestedGradeTarget:{id,kind},requestedGradeTicket:undefined,requestedLegendId:legendId}));changeMenu('GRADE_UP');}} onResult={cards=>setPackResultMulti(Array.isArray(cards)?cards:[cards])} showToast={showToast}/>

              {manager.pendingSkillChange && <div className="manager-overlay skill-choice-overlay"><section className="manager-dialog" role="dialog" aria-modal="true" aria-label="고급 변경권 세트 선택"><h2>고급 스킬변경권 · 세트 선택</h2><p>변경권 1장을 사용했습니다. {manager.pendingSkillChange.rulesVersion>=2?'신규 세트의 1번 슬롯은 플래티넘 이상을 보장합니다. 현재 레전드 카드의 고스변은 세 슬롯 각각 35%로 레전드 능력이 나옵니다. 최대 3개까지 가능합니다. 이미 뽑힌 대기 세트는 업데이트로 재추첨되지 않습니다.':'이전에 뽑은 대기 세트는 그대로 유지됩니다. 다음 사용부터 1번 슬롯 보장 규칙을 적용합니다.'} 둘 중 한 세트를 선택하면 다른 세트는 사라집니다. 새로고침해도 이 선택은 유지됩니다.</p><div className="skill-set-choices">{[['기존 세트',manager.pendingSkillChange.before,true],['신규 세트',manager.pendingSkillChange.after,false]].map(([label,skills,keep])=><section key={label}><h3>{label}</h3>{skills.map((skill,i)=><div key={i} data-skill-grade={skill.grade} className={`skill-choice-row ${GRADE_CONFIG[skill.grade].bg} ${GRADE_CONFIG[skill.grade].text}`}><b>{skill.name} {skill.level}</b><small>{skill.grade}</small></div>)}<button className="com2us-button" onClick={()=>resolvePremium(keep)}>{keep?'기존 세트 유지':'신규 세트 적용'}</button></section>)}</div></section></div>}
              {lotteryResult && <div className="manager-overlay"><section className="manager-dialog lottery-result" role="dialog" aria-modal="true" aria-label="포인트 복권 결과"><small>POINT LOTTERY</small><h2>포인트 복권 {lotteryResult.count}장 사용</h2><strong className="lottery-total">+{lotteryResult.points.toLocaleString()} P</strong><div className="record-chips">{Object.entries(lotteryResult.breakdown).map(([points,count])=><span key={points}>{Number(points).toLocaleString()} P × {count}장</span>)}</div><details><summary>당첨 금액·확률 보기</summary>{POINT_LOTTERY.map(p=><p key={p.points}>{p.points.toLocaleString()} P · {p.weight}%</p>)}</details><button className="primary" onClick={()=>setLotteryResult(null)}>복권 결과 확인</button></section></div>}
              {materialInfo&&<div className="manager-overlay" style={{zIndex:600}}><section className="manager-dialog" role="dialog" aria-modal="true" aria-label="레전드 재료 안내"><h2>{materialInfo.card.name} · 레전드 재료</h2><p>사용할 수 있는 레전드 목록입니다. 등록 후에는 회수할 수 없습니다.</p>{materialInfo.targets.map(t=><button key={t.id} className="material-target" onClick={()=>{if(manager.pendingSkillChange||manager.pendingCombination){showToast('진행 중인 결과를 먼저 선택해주세요.');return;}const next=prepareLegend(progressionState,t,FULL_DATABASE);setManager({...next.manager,requestedLegendId:t.id});setCurrentMenu('LEGEND_SCOUT');setMaterialInfo(null);setIsModalOpen(false);setDetailCard(null);setPackResultMulti([]);}}>{t.name} · {t.team} · {manager.scouting?.books?.[t.id]?.pledges.filter(Boolean).length||0}/12 등록</button>)}<button autoFocus onClick={()=>setMaterialInfo(null)}>닫기</button></section></div>}
              {detailCard && <PlayerDetail card={myPlayers.find(c=>c.uniqueId===detailCard.uniqueId)||detailCard} onClose={()=>setDetailCard(null)}/>}
              {coachResults.length>0&&<div className="manager-overlay coach-result-overlay"><section className="manager-dialog" role="dialog" aria-modal="true" aria-label="코치팩 개봉 결과"><h2>코치 영입 · {coachResults.length}명</h2><p>영입한 코치는 아이템 보관함이 아닌 코치 편성의 전용 목록에 저장됩니다. 경기에 편성해도 소모되지 않습니다.</p><div className="coach-result-grid">{coachResults.map(i=>{const c=COACH_CATALOG.find(c=>c.id===i.coachId);return <article key={i.id}><small>COACH · {c.team} '{String(c.year).slice(-2)}</small><CoachPortrait name={c.name} record={c}/><h3>{c.name}</h3><b>{c.role}</b>{materialLegends(i).length>0&&<button className="com2us-button" onClick={()=>{setMaterialInfo({card:i,targets:materialLegends(i)});setCoachResults([]);}}>L · 레전드 재료 확인</button>}<a href={c.source} target="_blank" rel="noreferrer">소속·보직 출처 ↗</a></article>;})}</div><button className="com2us-button" onClick={()=>{setCoachResults([]);changeMenu('COACHES');}}>코치 편성으로</button><button onClick={()=>setCoachResults([])}>코치 결과 닫기</button></section></div>}
              {packResultMulti.length > 0 && (
                  <div className="fixed inset-0 bg-black/90 flex items-center justify-center z-[200] p-4 backdrop-blur-sm overflow-y-auto">
                      <div className="flex flex-col items-center animate-pop-in py-10">
                          <h2 className="text-5xl font-black text-yellow-400 mb-10 drop-shadow-[0_0_20px_rgba(234,179,8,1)]">선수 영입 결과!</h2>
                          <div className="mb-10 flex flex-wrap justify-center gap-6 max-w-5xl">
                              {packResultMulti.map((p, i) => <BigResultCard key={i} p={p} />)}
                          </div>
                          <button onClick={() => setPackResultMulti([])} className="com2us-button border-2 border-white px-16 py-4 font-black text-3xl rounded shadow-2xl">확인</button>
                      </div>
                  </div>
              )}

              {coachPackSelection&&<CoachPackSelector selection={coachPackSelection} onCancel={()=>setCoachPackSelection(null)} onOpen={choice=>{
                try{
                  const result=openCoachPacks(progressionState,coachPackSelection.count,Math.random,{...choice,packId:coachPackSelection.packId});
                  commitProgression(result.state);
                  setCoachResults(result.coaches);
                  setCoachPackSelection(null);
                  setIsModalOpen(false);
                }catch(error){showToast(error.message);}
              }}/>}
              {yearSelectModal&&<div className="manager-overlay year-pack-overlay"><section className="manager-dialog year-pack-dialog" role="dialog" aria-modal="true" aria-label="단일연도 선택팩 연도 선택"><h2>단일연도 선택팩 · {yearSelectModal.count}개</h2><p>선택한 연도의 스페셜~플래티넘 선수만 등장합니다. 여러 팩은 같은 연도로 개봉하며, 보유함의 빈자리만큼 지급합니다.</p><label>선택 연도<select aria-label="선수팩 선택 연도" value={selectedPackYear} onChange={e=>setSelectedPackYear(e.target.value)}><option value="">연도를 선택하세요</option>{packYears(FULL_DATABASE).map(y=><option key={y} value={y}>{y}년</option>)}</select></label>{selectedPackYear&&<p>해당 연도 후보 {yearPackPool(FULL_DATABASE,selectedPackYear).length}개 시즌 카드 · 구단 무작위</p>}<div><button autoFocus onClick={()=>setYearSelectModal(null)}>취소</button><button className="com2us-button" disabled={!selectedPackYear} onClick={()=>{openPack(yearSelectModal.item,null,yearSelectModal.count,Number(selectedPackYear));setYearSelectModal(null);setIsModalOpen(false);}}>선택 연도로 개봉</button></div></section></div>}
              {teamSelectModal.isOpen && (
                  <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-[60] p-4">
                      <div className="com2us-panel p-6 w-full max-w-lg text-center rounded-xl">
                          <h3 className="text-2xl font-black mb-6 text-white">원하는 구단을 선택하세요</h3>
                          <div className="grid grid-cols-3 gap-4 mb-6">
                              {TEAMS.map(t => ( <button key={t} onClick={() => { openPack(teamSelectModal.item, t, teamSelectModal.count); setTeamSelectModal({isOpen: false, item: null, count: 1}); setIsModalOpen(false); }} className="bg-gray-800 border border-gray-500 py-3 font-bold hover:bg-blue-600 rounded text-gray-200">{t}</button> ))}
                          </div>
                          <button onClick={()=>setTeamSelectModal({isOpen:false, item:null, count: 1})} className="bg-gray-600 px-6 py-2 border border-gray-400 font-bold rounded text-white">취소</button>
                      </div>
                  </div>
              )}

              {settingsModal&&<TeamSettings id={teamCode} onAction={settingsAction} onClose={()=>setSettingsModal(false)} onReset={handleReset} onLogout={handleLogout}/>}

              {isModalOpen && (
                  <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4 lg:p-10">
                      <div className="com2us-panel w-full max-w-5xl p-6 relative flex flex-col h-[90vh] rounded-xl border-2 border-blue-500">
                          <button onClick={() => setIsModalOpen(false)} className="absolute -top-5 -right-5 bg-red-600 text-white w-12 h-12 border-2 border-white font-black text-xl rounded-full shadow-lg hover:bg-red-500">X</button>
                          <div className="grid grid-cols-2 gap-6 mb-6">
                              <button onClick={() => setModalTab('MAILBOX')} className={`sketch-tab text-xl rounded ${modalTab === 'MAILBOX' ? 'sketch-tab-active' : 'sketch-tab-inactive'}`}>우편함</button>
                              <button onClick={() => setModalTab('INVENTORY')} className={`sketch-tab text-xl rounded ${modalTab === 'INVENTORY' ? 'sketch-tab-active' : 'sketch-tab-inactive'}`}>보관함</button>
                          </div>
                          <div className="bg-gray-900 border border-gray-600 p-6 flex-1 flex flex-col relative overflow-hidden rounded">
                              <div className="flex-1 overflow-y-auto custom-scrollbar pr-2 pb-24">
                                  {modalTab === 'MAILBOX' && (
                                      mailbox.map(mail => (
                                          <div key={mail.id} className="bg-gray-800 border border-gray-600 mb-3 p-4 rounded">
                                              <div className="font-black text-xl text-white">{mail.title}</div>
                                              <div className="font-bold text-blue-400">{['PACK','LOTTERY'].includes(mail.type) ? `${mail.amount}장` : `${mail.amount.toLocaleString()} ${mail.type==='STAR'?'S':'P'}`}</div>
                                          </div>
                                      ))
                                  )}
                                  {modalTab === 'INVENTORY' && (
                                      groupedInventory.length === 0 ? (
                                          <div className="flex-1 flex items-center justify-center text-gray-500 font-bold text-2xl h-full mt-20">
                                              보관함이 비어있습니다.<br/>상점이나 우편함에서 아이템을 획득하세요!
                                          </div>
                                      ) : (
                                          groupedInventory.map(grp => (
                                              <div key={grp.coachId||grp.packId} className="inventory-item-row bg-gray-800 border border-gray-600 mb-3 flex justify-between items-center px-4 py-3 rounded">
                                                  <div>
                                                      <div className="font-black text-xl text-blue-300">{grp.name}</div>
                                                      <div className="font-bold text-gray-400 mt-1">수량: {grp.count}개</div>
                                                  </div>
                                                  <div className="inventory-open-actions">
                                                    {['legend_photo_ticket','legend_team_ticket','platinum_skill_guarantee','low_grade_up','mid_grade_up','grade_up','era_coach_material','legend_select_scout_ticket','legend_scout_ticket','transcend_ticket','coach_material','limit_break_ticket','legend_wild_material','signature_wild_material','signature_contract'].includes(grp.packId)?<button className="com2us-button" onClick={()=>openInventoryGroup(grp,1)}>사용 화면으로 이동</button>:<>
                                                    <button onClick={()=>openInventoryGroup(grp,1)}>1개 개봉</button>
                                                    <button disabled={grp.count<10} title={grp.count<10?'10개 이상 보유 시 사용할 수 있습니다.':''} onClick={()=>openInventoryGroup(grp,10)}>10개 개봉</button>
                                                    <button className="com2us-button" onClick={()=>openInventoryGroup(grp,grp.count)}>모두 개봉</button></>}
                                                  </div>
                                              </div>
                                          ))
                                      )
                                  )}
                              </div>
                              {modalTab === 'MAILBOX' && (
                                  <div className="absolute bottom-6 right-6">
                                      <button onClick={receiveAllMail} className="com2us-button px-8 py-4 font-black text-xl rounded shadow-lg">일괄 수령</button>
                                  </div>
                              )}
                          </div>
                      </div>
                  </div>
              )}
          </div></PlayerPreferencesProvider>
      );
    }
