import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {transcend,transcendQuote} from '../app/classic-progression.js';
import {playableCard} from '../app/club-rules.js';
import {levelLimit} from '../app/growth-rules.js';
const db=JSON.parse(fs.readFileSync(new URL('../data/catalog.json',import.meta.url)));
test('after first ticket unlock, transcend uses only same-player cards of any year/grade, protects sources and is atomic',()=>{const target={...playableCard(db[0],'PLATINUM'),level:20,limitBreaks:5,transcendBreaks:0},a={...playableCard(db[0],'NORMAL'),year:1988},b={...playableCard(db[0],'LEGEND'),year:2025},s={players:[target,a,b],manager:{},lineup:{},currency:{points:50,stars:20},inventory:[{packId:'transcend_ticket',id:'ticket'}]},first=transcend(s,target.uniqueId).state;assert.equal(levelLimit(first.players[0]),22);assert.equal(first.players.length,3);assert.equal(first.inventory.length,0);assert.deepEqual(transcendQuote(first.players[0]),{cap:22,next:24,tickets:0,cards:2});const before=structuredClone(first);assert.throws(()=>transcend({...first,manager:{lockedPlayerIds:[a.uniqueId]}},target.uniqueId,[a.uniqueId,b.uniqueId]),/잠금/);assert.throws(()=>transcend(first,target.uniqueId,[a.uniqueId,a.uniqueId]),/2장/);assert.throws(()=>transcend(first,target.uniqueId,[target.uniqueId,b.uniqueId]),/대상 본인/);assert.throws(()=>transcend({...first,players:first.players.map(c=>c.uniqueId===b.uniqueId?{...c,playerId:'other'}:c)},target.uniqueId,[a.uniqueId,b.uniqueId]),/같은 선수/);const result=transcend(first,target.uniqueId,[a.uniqueId,b.uniqueId]).state;assert.equal(result.players.length,1);assert.equal(levelLimit(result.players[0]),24);assert.equal(result.players[0].level,20);assert.equal(result.inventory.length,0);assert.deepEqual(result.currency,s.currency);assert.deepEqual(first,before);});

test('limit break tickets substitute one-for-one after the first unlock',()=>{
 const target={...playableCard(db[0],'PLATINUM'),limitBreaks:5,transcendBreaks:1};
 const source=playableCard(db[0],'NORMAL');
 const inventory=Array.from({length:14},(_,i)=>({id:i,packId:'limit_break_ticket'}));
 const state={players:[target,source],inventory,manager:{},lineup:{}};
 assert.throws(()=>transcend(state,target.uniqueId,[],3),/수량/);
 assert.throws(()=>transcend({...state,inventory:[]},target.uniqueId,[source.uniqueId],1),/부족/);
 const mixed=transcend(state,target.uniqueId,[source.uniqueId],1).state;
 assert.equal(mixed.players.length,1);
 assert.equal(mixed.inventory.length,13);
 let next=transcend(state,target.uniqueId,[],2).state;
 for(const count of [3,4,5])next=transcend(next,target.uniqueId,[],count).state;
 assert.equal(levelLimit(next.players[0]),30);
 assert.equal(next.inventory.length,0);
 assert.equal(next.players.length,2);
});
