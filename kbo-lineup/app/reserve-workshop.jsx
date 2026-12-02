'use client';

import {useState} from 'react';
import PlayerCard from './player-card.jsx';
import PlayerFilters from './player-filters.jsx';
import {EMPTY_FILTERS, filterPlayers} from './player-filters.js';
import {capacity, protectedIds} from './club-rules.js';
import {moveReserveCard, RESERVE_CAPACITY} from './reserve-roster.js';

export default function ReserveWorkshop({state, onCommit, showToast}) {
  const [toReserve, setToReserve] = useState(true);
  const [filters, setFilters] = useState({...EMPTY_FILTERS});
  const reserve = state.manager.reservePlayers || [];
  const source = toReserve ? state.players : reserve;
  const cards = filterPlayers(source, filters);
  const protectedCards = protectedIds(state.lineup, state.manager);
  const firstLimit = capacity(state.manager, state.players.length);
  const full = toReserve ? reserve.length >= RESERVE_CAPACITY : state.players.length >= firstLimit;

  function move(id) {
    try {
      onCommit(moveReserveCard(state, id, toReserve));
      showToast(toReserve ? '2군 보관함으로 옮겼습니다.' : '1군 보유함으로 꺼냈습니다.');
    } catch (error) {
      showToast(error.message);
    }
  }

  return (
    <section className="progression-workshop">
      <h1>2군 보관함</h1>
      <p>1군 {state.players.length}/{firstLimit}장 · 2군 {reserve.length}/{RESERVE_CAPACITY}장</p>
      <p>2군 카드를 편성하거나 재료로 쓰려면 1군으로 꺼내세요. 카드 성장과 고유능력은 보존됩니다.</p>
      <div className="workshop-toolbar">
        <button aria-pressed={toReserve} onClick={()=>{setToReserve(true);setFilters({...EMPTY_FILTERS});}}>1군에서 보관하기</button>
        <button aria-pressed={!toReserve} onClick={()=>{setToReserve(false);setFilters({...EMPTY_FILTERS});}}>2군에서 꺼내기</button>
      </div>
      <PlayerFilters value={filters} onChange={setFilters} teams={[...new Set(source.map(card=>card.team))]}/>
      {full && <p role="status">옮길 보관함에 빈자리가 없습니다.</p>}
      <div className="workshop-cards">
        {cards.map(card=>{
          const blocked = protectedCards.has(card.uniqueId) || card.locked || card.isLocked;
          return <div key={card.uniqueId}>
            <PlayerCard card={card}/>
            <button className="com2us-button" disabled={full || blocked} onClick={()=>move(card.uniqueId)}>
              {toReserve ? '2군으로' : '1군으로'}
            </button>
            {blocked && <p>편성·등록·잠금 또는 경기 중</p>}
          </div>;
        })}
      </div>
      {!cards.length && <p>표시할 카드가 없습니다.</p>}
    </section>
  );
}
