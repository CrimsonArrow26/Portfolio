// Every click lands like a small impact frame: an ink flash, then a burst with speed lines.
import {useEffect,useState} from 'react'
import './click-impact.css'

const SPIKES=[52,30,58,26,46,33,60,28,49,31,56,27]
const star=(scale:number)=>SPIKES.flatMap((reach,i)=>[[reach,i],[15,i+.5]]).map(([r,at])=>{
  const angle=at/SPIKES.length*Math.PI*2
  return `${(r*scale*Math.cos(angle)).toFixed(1)},${(r*scale*Math.sin(angle)).toFixed(1)}`
}).join(' ')
const BACK=star(1), FRONT=star(.72)
const RAYS=Array.from({length:14},(_,i)=>({angle:i*25.7,from:44+i%3*5,to:70+i*7%5*6,wide:1.4+i%4}))
const LIFE=360

declare global {interface Window {Sound?:{impact:(size:number)=>void;drawer:(opens:boolean)=>void}}}
type Hit={id:number,x:number,y:number,turn:number}
let next=0

export default function ClickImpact() {
  const [hits,setHits]=useState<Hit[]>([])
  useEffect(()=>{
    const calm=matchMedia('(prefers-reduced-motion:reduce)'), timers=new Set<number>()
    const strike=(event:MouseEvent)=>{
      // detail is 0 when a key pressed the button; the game has its own effects.
      if(calm.matches || !event.detail || (event.target as Element).closest?.('.game')) return
      const hit={id:next++,x:event.clientX,y:event.clientY,turn:Math.random()*360}
      setHits(old=>[...old.slice(-3),hit])
      if(!(event.target as Element).closest?.('#sound')) window.Sound?.impact(.25)   // that button has its own sound
      const timer=window.setTimeout(()=>{timers.delete(timer);setHits(old=>old.filter(h=>h.id!==hit.id))},LIFE)
      timers.add(timer)
    }
    const clear=()=>setHits([])   // turning motion off also takes away the burst of that click
    window.addEventListener('click',strike,true)
    calm.addEventListener('change',clear)
    return ()=>{window.removeEventListener('click',strike,true);calm.removeEventListener('change',clear);timers.forEach(clearTimeout)}
  },[])
  return hits.map(({id,x,y,turn})=>
    <svg key={id} className="hit" viewBox="-100 -100 200 200" aria-hidden="true" style={{left:x,top:y}}>
      <g transform={`rotate(${turn})`}>
        <g className="hit-rays">{RAYS.map(({angle,from,to,wide},i)=>
          <path key={i} transform={`rotate(${angle})`} fill={i%4===1 ? 'var(--signal)' : 'var(--ink)'} d={`M${from} 0L${to} ${-wide}V${wide}Z`}/>)}</g>
        <g className="hit-burst">
          <polygon points={BACK} fill="var(--signal)"/>
          <polygon points={FRONT} fill="#fffdf3" stroke="var(--ink)" strokeWidth="3"/>
        </g>
        <polygon className="hit-flash" points={BACK} fill="var(--ink)"/>
      </g>
    </svg>)
}
