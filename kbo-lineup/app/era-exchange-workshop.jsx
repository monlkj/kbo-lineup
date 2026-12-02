'use client';

import {useState} from 'react';
import PlayerCard from './player-card.jsx';
import {ERA_EXCHANGE_STARS, eraExchangeBlockReason, exchangeEraSignature} from './era-exchange.js';

const reward = ERA_EXCHANGE_STARS.toLocaleString('ko-KR');

export default function EraExchangeWorkshop({state, onCommit, showToast}) {
  const [selectedId, setSelectedId] = useState(null);
  const [confirm, setConfirm] = useState(false);
  const cards = state.players.filter(card => !eraExchangeBlockReason(state, card));
  const selected = cards.find(card => card.uniqueId === selectedId);

  function exchange() {
    if (!selected) return;
    try {
      onCommit(exchangeEraSignature(state, selected.uniqueId));
      setSelectedId(null);
      setConfirm(false);
      showToast(`${reward}스타를 받았습니다.`);
    } catch (error) {
      showToast(error.message);
    }
  }

  return (
    <section className="progression-workshop">
      <h1>연대 시그니처 교환소</h1>
      <p>연대 시그니처 카드 1장으로 {reward}스타를 받습니다.</p>
      <div className="workshop-panel">
        <div className="workshop-cards">
          {cards.map(card => <PlayerCard key={card.uniqueId} card={card}
            deferSingleClick={false} selected={card.uniqueId === selectedId}
            onClick={() => setSelectedId(card.uniqueId)}/>)}
        </div>
        {cards.length === 0 && <p>교환 가능한 연대 시그니처 카드가 없습니다.</p>}
        {selected && <button className="com2us-button" onClick={() => setConfirm(true)}>
          {selected.name} 카드 교환하기
        </button>}
      </div>
      {confirm && selected && (
        <div className="manager-overlay">
          <section className="manager-dialog" role="dialog" aria-modal="true" aria-label="연대 시그니처 교환 확인">
            <h2>연대 시그니처 교환 확인</h2>
            <PlayerCard card={selected} inspectable={false}/>
            <p>이 카드 1장이 영구 소모되고 {reward}스타가 즉시 지급됩니다.</p>
            <button autoFocus onClick={() => setConfirm(false)}>취소</button>
            <button className="com2us-button" onClick={exchange}>교환 확정</button>
          </section>
        </div>
      )}
    </section>
  );
}
