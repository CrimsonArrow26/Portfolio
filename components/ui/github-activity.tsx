// Analytics section: a year of public GitHub activity. The particles build one square
// per day inside .gh-plot (see shapes.js); `npm run github` refreshes the data.
import {useEffect,useMemo,useState} from 'react'
import {motion,useReducedMotion} from 'framer-motion'
import activity from '@/github-activity.json'
import {chart,days,shade,SHADES,TILE,TOWER} from '@/activity-chart'
import CountUp from './count-up'
import Decoded from './decoded'
import './github-activity.css'

const {user,year,since,allTime,repositories,languages}=activity
const on=(date:string,options:Intl.DateTimeFormatOptions)=>
  new Date(date+'T00:00:00Z').toLocaleDateString('en-GB',{timeZone:'UTC',...options})
const day=days.reduce((a,b)=>b[1]>a[1] ? b : a)
const last=days[days.length-1][0]
let run=0
const streak=Math.max(...days.map(d=>run=d[1] ? run+1 : 0))
const active=days.filter(d=>d[1]).length
const facts:[value:number,name:string,note:string][]=[
  [active,'active days',Math.round(active/days.length*100)+'% of the last year'],
  [streak,'day streak','my longest run'],
  [day[1],'in one day','on '+on(day[0],{day:'numeric',month:'long',year:'numeric'})],
]
// The four most used languages, then everything else.
const main=languages.slice(0,4) as [name:string,count:number][]
const stack=[...main,['Other',repositories.own-main.reduce((sum,[,count])=>sum+count,0)] as [string,number]].filter(([,count])=>count>0)

const short:Intl.DateTimeFormatOptions={day:'numeric',month:'short',year:'numeric'}
const label=(count:number)=>count===1 ? 'contribution' : 'contributions'
// Phones have room for half a year. Keep in step with github-activity.css.
const NARROW='(max-width:767.98px)'

const LEAN=-TOWER.y[0], NEAR=TOWER.y[1], SIDE=LEAN*TILE, FRONT=NEAR*TILE
declare global {interface Window {Journey?:{stand:(deep:boolean)=>void}}}

function Chart({deep}:{deep:boolean}) {
  const [narrow,setNarrow]=useState(()=>matchMedia(NARROW).matches)
  const [at,setAt]=useState<number|null>(null)
  useEffect(()=>{
    const query=matchMedia(NARROW), change=()=>{setNarrow(query.matches);setAt(null)}
    query.addEventListener('change',change)
    return ()=>query.removeEventListener('change',change)
  },[])
  const {shown,corner,tile,find,width,height:tall}=useMemo(()=>chart(narrow ? 26 : 54,deep),[narrow,deep])
  const end=shown.length-1
  const place=(x:number,y:number)=>({left:`${x/width*100}%`,top:`${y/tall*100}%`})
  const point=(event:React.PointerEvent)=>{
    const box=event.currentTarget.getBoundingClientRect()
    setAt(find((event.clientX-box.left)/box.width*width,(event.clientY-box.top)/box.height*tall))
  }
  const keys=(event:React.KeyboardEvent)=>{
    const from=at ?? end
    const to={ArrowLeft:from-7,ArrowRight:from+7,ArrowUp:from-1,ArrowDown:from+1,Home:0,End:end}[event.key]
    if(to===undefined) return
    event.preventDefault()
    if(to>=0 && to<=end) setAt(to)
  }
  // The first week of each month gets a label.
  const starts=shown.flatMap(([date],i)=>i && i%7===0 && date.slice(5,7)!==shown[i-7][0].slice(5,7) ? [i] : [])
  const now=shown[at ?? end], {x,y,up}=tile(at ?? end)
  const weeks=narrow ? 26 : 27
  // Month names sit above the squares, but in front of the towers.
  const month=(i:number)=>{const [mx,my]=corner(deep ? i+6 : i);return deep ? place(mx-LEAN,my+NEAR) : place(mx,my)}
  const weekday=(i:number)=>{const [wx,wy]=corner(i);return {top:place(0,wy+(deep ? NEAR : 1)/2).top,right:`${(1-(deep ? wx-LEAN : 0)/width)*100}%`}}
  return <figure className="gh-chart">
    <div className="gh-plot" tabIndex={0} role="slider" aria-label="GitHub contributions by day"
      aria-valuemin={1} aria-valuemax={end+1} aria-valuenow={(at ?? end)+1}
      aria-valuetext={`${now[1]} ${label(now[1])}, ${on(now[0],short)}`} style={{aspectRatio:`${width} / ${tall}`}}
      onPointerMove={point} onPointerDown={point} onPointerLeave={event=>{if(event.pointerType==='mouse') setAt(null)}}
      onKeyDown={keys} onFocus={event=>{if(event.currentTarget.matches(':focus-visible')) setAt(a=>a ?? end)}} onBlur={()=>setAt(null)}>
      <div aria-hidden="true" className={deep ? 'gh-deep' : undefined}>
        {starts.map(i=><span key={i} className="gh-month" style={month(i)}>{on(shown[i][0],{month:'short'})}</span>)}
        {Array.from({length:Math.ceil(shown.length/7/weeks)},(_,row)=>[1,3,5].map(i=>
          <span key={row+'-'+i} className="gh-weekday" style={weekday(row*weeks*7+i)}>{on(shown[i][0],{weekday:'short'})}</span>))}
      </div>
      {at!==null && <>
        {deep ? <svg className="gh-outline" viewBox={`0 0 ${width} ${tall}`} aria-hidden="true">
          <path d={`M${x-SIDE} ${y+FRONT}v${-up}L${x} ${y-up}h${TILE}v${up}l${-SIDE} ${FRONT}z`}/>
        </svg> : <i className="gh-mark" aria-hidden="true" style={{...place(x,y),width:`${TILE/width*100}%`,background:SHADES[shade(now[1])]}}/>}
        <span className="gh-tip" data-side={x<width/2 ? 'right' : 'left'} style={place(x+TILE/2,deep ? y-up : y+TILE/2)}>
          <strong>{now[1]}</strong> {label(now[1])}<br/>{on(now[0],short)}
        </span>
      </>}
    </div>
    <figcaption>
      <span>One {deep ? 'tower' : 'square'} per day, last {narrow ? 'six months' : 'year'}</span>
      <span className="gh-key">Less {SHADES.map(color=><i key={color} style={{background:color}}/>)} More</span>
    </figcaption>
  </figure>
}

export default function GithubActivity() {
  const still=useReducedMotion()
  const [deep,setDeep]=useState(false)
  useEffect(()=>window.Journey?.stand(deep),[deep])
  return <>
    <h2><Decoded text="Analytics / Proof of work"/></h2>
    <div className="gh-copy">
      <p className="gh-total"><strong><CountUp to={year.count} mode="roll" easing="expo" duration={1.8}/></strong> GitHub contributions in {year.name}</p>
      <p className="gh-all"><strong><CountUp to={allTime} easing="expo" duration={1.4} delay={.2}/></strong> total contributions since {since}</p>
      <dl className="gh-facts">
        {facts.map(([value,name,note])=><div key={name}><dt><b>{name}</b> {note}</dt><dd><CountUp to={value} easing="expo" duration={1.4} delay={.2}/></dd></div>)}
      </dl>
      <div className="gh-actions">
        <a className="out" href={'https://github.com/'+user}>View GitHub profile <svg aria-hidden="true"><use href="#arrow"/></svg></a>
        <button className="out" type="button" onClick={()=>setDeep(on=>!on)}>View in {deep ? '2D' : '3D'}</button>
      </div>
    </div>
    <Chart deep={deep}/>
    <div className="gh-more">
      <h3>What I build with <span>Share of my public repositories by main language, forks left out</span></h3>
      <ul className="gh-stack">
        {stack.map(([name,count],i)=><li key={name} style={{flexGrow:count}}>
          <motion.i aria-hidden="true" style={{originX:0,'--share':count/stack[0][1]} as React.CSSProperties & {originX:number}}
            initial={still ? false : {scaleX:0}} whileInView={{scaleX:1}} viewport={{once:true}}
            transition={{type:'spring',stiffness:160,damping:24,delay:i*.09}}/>
          <strong>{name}</strong> <span>{Math.round(count/repositories.own*100)}%</span>
        </li>)}
      </ul>
    </div>
    <p className="gh-note">Public GitHub data, last counted on {on(last,{day:'numeric',month:'long',year:'numeric'})}.</p>
  </>
}
