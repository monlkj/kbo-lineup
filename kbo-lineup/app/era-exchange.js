import {isEraSignature} from './era-signature.js';
import {releaseReason} from './player-management.js';

export const ERA_EXCHANGE_STARS = 20000;

export function eraExchangeBlockReason(state, card) {
  if (!isEraSignature(card)) return '보유 중인 연대 시그니처를 선택하세요.';
  return releaseReason(state, card, {allowSpecial: true, protectLegend: false});
}

export function exchangeEraSignature(state, id) {
  if (state.manager.pendingCombination || state.manager.pendingSkillChange) {
    throw Error('진행 중인 결과 선택을 먼저 완료하세요.');
  }
  const card = state.players.find(player => player.uniqueId === id);
  const reason = eraExchangeBlockReason(state, card);
  if (reason) throw Error(reason);
  return {
    ...state,
    players: state.players.filter(player => player.uniqueId !== id),
    currency: {...state.currency, stars: state.currency.stars + ERA_EXCHANGE_STARS},
    manager: {
      ...state.manager,
      favoritePlayerIds: (state.manager.favoritePlayerIds || []).filter(playerId => playerId !== id),
    },
  };
}
