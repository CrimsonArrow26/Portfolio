// Analytics section: a year of public GitHub activity. The particles build one square
// per day inside .gh-plot (see shapes.js); `npm run github` refreshes the data.
import {useEffect,useMemo,useRef,useState} from 'react'
import {motion} from 'framer-motion'
import {useStill} from './use-still'
import activity from '@/github-activity.json'
import {chart,days,shade,SHADES,TILE,TOWER} from '@/activity-chart'
import CountUp from './count-up'
import Decoded from './decoded'
import Endorsements from './endorsements'
import './github-activity.css'

const {user,year,since,allTime,repositories,languageRepositories,languages}=activity
const on=(date:string,options:Intl.DateTimeFormatOptions)=>
  new Date(date+'T00:00:00Z').toLocaleDateString('en-GB',{timeZone:'UTC',...options})
const years=activity.years as [year:number,count:number][]
const day=days.reduce((a,b)=>b[1]>a[1] ? b : a)
const last=days[days.length-1][0]
let run=0
const streak=Math.max(...days.map(d=>run=d[1] ? run+1 : 0))
const active=days.filter(d=>d[1]).length
const facts:[value:number,name:string,note:string][]=[
  [allTime,'total contributions','since '+since],
  [active,'active days',Math.round(active/days.length*100)+'% of the last year'],
  [streak,'day streak','my longest run'],
  [day[1],'in one day','on '+on(day[0],{day:'numeric',month:'long',year:'numeric'})],
]
// The seven largest languages, then everything else, so the list adds up to 100.
const main=(languages as [name:string,share:number][]).slice(0,7)
const rest=Math.round((100-main.reduce((sum,[,share])=>sum+share,0))*10)/10
const mix:typeof main=rest>0 ? [...main,['Other',rest]] : main
const most=Math.max(...years.map(([,count])=>count),1)
const short:Intl.DateTimeFormatOptions={day:'numeric',month:'short',year:'numeric'}
const label=(count:number)=>count===1 ? 'contribution' : 'contributions'
// Phones have room for half a year. Keep in step with github-activity.css.
const NARROW='(max-width:767.98px)'

const LEAN=-TOWER.y[0], NEAR=TOWER.y[1], SIDE=LEAN*TILE, FRONT=NEAR*TILE
// The latest year beside the one before it, worded so that it is true for any two counts.
function Grew() {
  const [name,count]=years[years.length-1], before=years[years.length-2]
  const soFar=last<name+'-12-31' ? ' so far' : ''
  if(!before) return <><strong>{count}</strong> {label(count)} in {name}{soFar}.</>
  const [was,had]=before, times=had ? count/had : 0, gap=Math.abs(count-had)
  if(times>=1.1) return <><strong>{times.toFixed(1)}×</strong> as many contributions in {name}{soFar} as in {was}.</>
  if(!gap) return <><strong>As many</strong> contributions in {name}{soFar} as in {was}.</>
  return <><strong>{gap} {count>had ? 'more' : 'fewer'}</strong> {label(gap)} in {name}{soFar} than in {was}.</>
}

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

// A bar grows from its base when it comes into view, the way the titles
// decode, and again each time it comes back. It only empties once it is out of sight.
function Bar({axis,order,children,...rest}:{axis:'scaleX'|'scaleY',order:number,className?:string,style?:React.CSSProperties,children?:React.ReactNode}) {
  const still=useStill()
  const place=useRef<HTMLDivElement>(null)
  const [full,setFull]=useState(false)
  useEffect(()=>{
    const around=place.current!.parentElement!
    const enter=new IntersectionObserver(seen=>{if(seen[seen.length-1].isIntersecting) setFull(true)},{rootMargin:'0px 0px -6% 0px'})
    const leave=new IntersectionObserver(seen=>{if(!seen[seen.length-1].isIntersecting) setFull(false)})
    enter.observe(around)
    leave.observe(around)
    return ()=>{enter.disconnect();leave.disconnect()}
  },[])
  return <motion.div ref={place} aria-hidden="true" {...rest} style={{...rest.style,originX:0,originY:1}}
    initial={still ? false : {[axis]:0}} animate={{[axis]:full || still ? 1 : 0}}
    transition={full && !still ? {type:'spring',stiffness:110,damping:22,delay:order*.07} : {duration:0}}>{children}</motion.div>
}

export default function GithubActivity() {
  const [deep,setDeep]=useState(false)
  useEffect(()=>window.Journey?.stand(deep),[deep])
  return <>
    <h2><Decoded text="Analytics"/></h2>
    <div className="gh-copy">
      <p className="gh-total"><strong><CountUp to={year.count} mode="roll" easing="expo" duration={1.8}/></strong> GitHub contributions in {year.name}</p>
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
      <section className="gh-block">
        <h3>Language mix</h3>
        <p>Average share of code across my {languageRepositories} public repositories{languageRepositories<repositories.own ? ' that have code' : ''}, forks left out.</p>
        <div><Bar axis="scaleX" order={0} className="gh-strip">
          {mix.map(([name,share])=><i key={name} style={{flexGrow:share}}/>)}
        </Bar></div>
        <ul className="gh-mix">
          {mix.map(([name,share],i)=><li key={name}>
            <strong>{name}</strong> <span>{share.toFixed(1)}%</span>
            <b aria-hidden="true"><Bar axis="scaleX" order={i%4} style={{width:`${share/Math.max(...mix.map(row=>row[1]))*100}%`}}/></b>
          </li>)}
        </ul>
      </section>
      <section className="gh-block">
        <h3>Contributions per year</h3>
        <div className="gh-columns">
          <div aria-hidden="true"><i/><i/><i/></div>
          <ul>
            {years.map(([name,count],i)=><li key={name} style={{'--high':count/most} as React.CSSProperties}>
              <span>{name}</span>
              <div><strong>{count}<span className="gh-sr"> {label(count)}</span></strong><Bar axis="scaleY" order={i*3}/></div>
            </li>)}
          </ul>
        </div>
        <p className="gh-grew"><Grew/></p>
      </section>
    </div>
    <Endorsements/>
    <p className="gh-note">Public GitHub data, last counted on {on(last,{day:'numeric',month:'long',year:'numeric'})}.</p>
  </>
}
