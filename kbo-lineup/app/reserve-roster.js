import {capacity, protectedIds} from './club-rules.js';

export const RESERVE_CAPACITY = 300;

export function moveReserveCard(state, id, toReserve) {
  const reserve = state.manager.reservePlayers || [];
  const source = toReserve ? state.players : reserve;
  const card = source.find(player => player.uniqueId === id);
  if (!card) throw Error('옮길 카드를 다시 선택하세요.');
  if (state.manager.pendingSkillChange || state.manager.pendingCombination) {
    throw Error('진행 중인 결과 선택을 먼저 완료하세요.');
  }
  if (protectedIds(state.lineup, state.manager).has(id) || card.locked || card.isLocked) {
    throw Error('편성·등록·잠금 또는 경기 중인 카드는 옮길 수 없습니다.');
  }

  const destination = toReserve ? reserve : state.players;
  const limit = toReserve ? RESERVE_CAPACITY : capacity(state.manager, state.players.length);
  if (destination.length >= limit) throw Error('옮길 보관함에 빈자리가 없습니다.');
  if (destination.some(player => player.uniqueId === id)) throw Error('이미 옮긴 카드입니다.');

  const remaining = source.filter(player => player.uniqueId !== id);
  const added = [...destination, card];
  return {
    ...state,
    players: toReserve ? remaining : added,
    manager: {...state.manager, reservePlayers: toReserve ? added : remaining},
  };
}
