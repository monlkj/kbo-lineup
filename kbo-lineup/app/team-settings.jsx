'use client';

import {useEffect,useState} from 'react';
import {Trash2} from 'lucide-react';

export async function teamRequest(action,fields={}){
 const response=await fetch('/api/team',{
  method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...fields}),
 });
 const result=await response.json();
 if(!response.ok)throw Error(result.error);
 return result;
}

const unitLabel=unit=>unit==='stars'?'스타':'포인트';
const statusLabel={pending:'수락 대기',accepted:'수락 완료',declined:'거절됨',cancelled:'취소됨'};
const passwordField={type:'password',autoComplete:'current-password',required:true,minLength:8,maxLength:128};

export default function TeamSettings({id,onAction,onClose,onReset,onLogout}){
 const [gifts,setGifts]=useState([]),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const run=async(action,fields={},success='')=>{
  setBusy(true);setMessage('');
  try{
   const result=await onAction(action,fields);
   setGifts(result.gifts);setMessage(success);
   return true;
  }catch(error){setMessage(error.message);return false;}
  finally{setBusy(false);}
 };
 useEffect(()=>{void run('settings');},[]);
 const update=async event=>{
  event.preventDefault();
  const form=event.currentTarget;
  if(await run('update',Object.fromEntries(new FormData(form)), '팀 계정 정보를 수정했습니다.')){
   form.elements.password.value='';form.elements.newPassword.value='';
  }
 };
 const send=async event=>{
  event.preventDefault();
  const form=event.currentTarget,fields=Object.fromEntries(new FormData(form));
  form.elements.recipientPassword.value='';
  if(await run('send',{...fields,amount:Number(fields.amount)},'나눔 요청을 보냈습니다. 받는 계정이 수락하면 재화가 이동합니다.'))form.reset();
 };
 return <div className="manager-overlay"><section className="manager-dialog max-h-[90vh] overflow-y-auto" role="dialog" aria-modal="true" aria-label="팀 설정">
  <h2>팀 설정</h2>
  <form onSubmit={update} key={id}>
   <fieldset disabled={busy} className="grid gap-2 py-3">
    <legend>팀 계정 정보 수정</legend>
    <label>아이디 <input name="id" defaultValue={id} minLength={2} maxLength={24} required autoComplete="username"/></label>
    <label>현재 비밀번호 <input name="password" {...passwordField}/></label>
    <label>새 비밀번호 <input name="newPassword" type="password" minLength={8} maxLength={128} autoComplete="new-password" placeholder="바꿀 때만 입력"/></label>
    <button className="com2us-button">계정 정보 저장</button>
   </fieldset>
  </form>
  <form onSubmit={send}>
   <fieldset disabled={busy} className="grid gap-2 py-3">
    <legend>재화 나눔</legend>
    <label>받는 구단 아이디 <input name="recipient" required minLength={2} maxLength={24} autoComplete="off"/></label>
    <label>받는 구단 비밀번호 <input name="recipientPassword" {...passwordField} autoComplete="off"/></label>
    <label>재화 <select name="unit"><option value="points">포인트</option><option value="stars">스타</option></select></label>
    <label>수량 <input name="amount" type="number" min="1" step="1" required/></label>
    <button className="com2us-button">나눔 요청 보내기</button>
   </fieldset>
  </form>
  <div className="flex items-center justify-between gap-3"><h3>보낸 요청·받은 요청</h3><button type="button" disabled={busy} onClick={()=>run('settings')}>새로고침</button></div>
  <ul className="grid gap-2 py-2">
   {gifts.map(gift=><li key={gift.id} className="border border-slate-600 p-2">
    <div className="flex items-center justify-between gap-3"><span>{gift.incoming?`${gift.sender}에서 받기`:`${gift.recipient}에게 보내기`} · {Number(gift.amount).toLocaleString()} {unitLabel(gift.unit)} · {statusLabel[gift.status]}</span>
    {gift.status!=='pending'&&<button type="button" disabled={busy} className="shrink-0 rounded border border-slate-500 p-2 hover:bg-slate-700" aria-label="이 나눔 내역 숨기기" title="나눔 내역 숨기기" onClick={()=>run('hide',{giftId:gift.id},'내 목록에서 숨겼습니다.')}><Trash2 size={18} aria-hidden="true"/></button>}
    </div>
    {gift.status==='pending'&&(gift.incoming?<div className="flex gap-2">
     <button type="button" disabled={busy} onClick={()=>run('accept',{giftId:gift.id},'나눔 재화를 받았습니다.')}>수락</button>
     <button type="button" disabled={busy} onClick={()=>run('decline',{giftId:gift.id},'요청을 거절했습니다.')}>거절</button>
    </div>:<button type="button" disabled={busy} onClick={()=>run('cancel',{giftId:gift.id},'요청을 취소했습니다.')}>요청 취소</button>)}
   </li>)}
   {!gifts.length&&<li>나눔 요청이 없습니다.</li>}
  </ul>
  <p role="status">{message}</p>
  <div className="flex flex-wrap gap-3 pt-3">
   <button type="button" disabled={busy} onClick={onLogout}>로그아웃</button>
   <button type="button" disabled={busy} onClick={onReset}>게임 초기화</button>
   <button type="button" disabled={busy} onClick={onClose}>닫기</button>
  </div>
 </section></div>;
}
