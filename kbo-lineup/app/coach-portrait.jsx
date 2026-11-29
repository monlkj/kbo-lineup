'use client';
import {useState} from 'react';
import {coachPortrait} from './coaching.js';
export default function CoachPortrait({name,record}){const p=coachPortrait(record||name),[failed,setFailed]=useState(false);return <span className="coach-face" aria-label={`${name} 코치 얼굴`}>{p&&!failed?<img src={p.atlas} alt={`${name} 코치 사진`} loading="lazy" draggable={false} onError={()=>setFailed(true)} style={{width:p.width/p.tileWidth*100+'%',height:p.height/p.tileHeight*100+'%',left:-p.x/p.tileWidth*100+'%',top:-p.y/p.tileHeight*100+'%'}}/>:<span>{name.slice(0,1)}<small>사진 미확인</small></span>}</span>;}
