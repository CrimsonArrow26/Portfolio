// Archive section: a parcel falls from the laptop in Selected work, lands on the cabinet
// with an impact frame, then scrolling opens one project drawer at a time.
import {memo,useEffect,useRef,useState} from 'react'
import {Box,Plate,Press,project} from 'react-isokit'
import 'react-isokit/styles.css'
import Decoded from './decoded'
import {useStill} from './use-still'
import './archive-cabinet.css'

const COL=59, W=2*COL, D=64, H=22, ROWS=5, FLOOR=8, OPEN=42
const base={x:-8,y:-8,z:0,w:W+16,d:D+OPEN+18,h:FLOOR}
const TOP=FLOOR+ROWS*H
const parcel={x:38,y:13,z:TOP,w:42,d:38,h:26}
// Keep in step with the pinned media query in archive-cabinet.css.
const PINNED='(min-width:1024px) and (min-height:680px) and (prefers-reduced-motion:no-preference)'
const REDUCED='(prefers-reduced-motion:reduce)'

// icon: one cube per '#'. A project without href has private code, so its row is not a link.
const GH='https://github.com/CrimsonArrow26/'
const items:{title:string;text:string;href?:string;icon:string[]}[]=[
  {title:'NeuroScope 3D',text:'Tumour regions in 3D brain MRI scans',
    icon:['.##.##.','###.###','#.#.#.#','###.###','#.#.#.#','###.###','.##.##.']},
  {title:'Peak Lyrics',text:'Windows lyrics that react to the music',
    icon:['..#####','..#...#','..#...#','..#...#','###.###','###.###']},
  {title:'NMIET Appraisal',text:'Staff appraisals for my college, with a team',href:'https://github.com/Ganeshbeldar015/Benchmark',
    icon:['...#...','..###..','#######','.#####.','..###..','.##.##.','##...##']},
  {title:'CarexAi',text:'Voice interface for AI consultations',href:GH+'Carex.Ai',
    icon:['..###..','..###..','#.###.#','#.###.#','.#####.','...#...','..###..']},
  {title:'CET Explorer',text:'College cutoffs by CET percentile',href:'https://cet2026.vercel.app',
    icon:['.....##','.....##','..##.##','..##.##','#.##.##','#.##.##']},
  {title:'Secure Health',text:'Encrypted, patient-controlled records',href:'https://v0-secure-health-blockchain.vercel.app',
    icon:['..###..','..###..','#######','#######','#######','..###..','..###..']},
  {title:'Block Vote',text:'Voting on Ethereum smart contracts',href:GH+'Block-Vote',
    icon:['......#','.....##','#...##.','##.##..','.###...','..#....']},
  {title:'StudySync',text:'Video courses with an admin view',href:GH+'studysync-kdm',
    icon:['##.....','####...','######.','#######','######.','####...','##.....']},
  {title:'Moon Portal',text:'A moon viewer made with Three.js',href:GH+'Moon-Portal',
    icon:['..####.','.###...','###....','###....','###....','.###...','..####.']},
  {title:'SoulSignal',text:'Mobile chat app on Expo and Supabase',href:GH+'SoulApp',
    icon:['.##.##.','#######','#######','.#####.','..###..','...#...']},
]
const LAST=items.length-1
const number=(k:number)=>String(k+1).padStart(2,'0')
const floorOf=(k:number)=>FLOOR+(ROWS-1-Math.floor(k/2))*H

const clamp=(v:number)=>Math.min(1,Math.max(0,v))

const CELL=5
const Cube=memo(function Cube({x,y,z}:{x:number;y:number;z:number}) {
  return <Box x={x} y={y} z={z} w={CELL} d={7} h={CELL}/>
})

// Loose cubes gather into the project's icon, as the particles do in the intro.
function Icon({k,form}:{k:number;form:number}) {
  const map=items[k].icon, x0=(k%2)*COL+(COL-map[0].length*CELL)/2, z0=floorOf(k)+H-3
  return <g className="ac-cobalt ac-art" opacity={clamp(form*2)}>
    {map.map((_,i)=>map.length-1-i).flatMap(row=>[...map[row]].map((c,col)=>{
      if(c!=='#') return null
      const seed=row*7+col, away=(1-form)*(26+seed*17%40), angle=seed*2.4
      return <g key={seed} transform={`translate(${Math.cos(angle)*away} ${Math.sin(angle)*away-(1-form)*18})`}>
        <Cube x={x0+col*CELL} y={D+16} z={z0+(map.length-1-row)*CELL}/>
      </g>
    }))}
  </g>
}

// Same burst silhouette as the intro landing in Impact.jsx.
function Star() {
  return <>
    <path fill="var(--signal)" d="M0-165 22-83 112-176 64-80 238-131 103-45 292-31 83 2 265 96 93 53 153 157 39 85 12 187-13 91-88 149-43 37-132 8-47-17-104-111-19-63Z"/>
    <path fill="#fffdf3" stroke="#101010" strokeWidth="2" vectorEffect="non-scaling-stroke" d="M-12-95 27-75 83-126 64-54 187-97 80-22 212-22 63 8 167 68 73 49 112 135 33 78 4 140-14 63-65 90-29 16-93-5-29-18-70-80-10-44Z"/>
  </>
}

function Rays({x,y}:{x:number;y:number}) {
  return <svg className="ac-rays" viewBox="0 0 1000 600" preserveAspectRatio="none" aria-hidden="true">
    {Array.from({length:44},(_,i)=>{
      const n=i%11, edge=Math.floor(i/11)
      const w=[6,34,12,18,3][i%5], reach=.3+(i*17%9)*.05
      const px=edge<2?n*96:edge===2?0:1000, py=edge===0?0:edge===1?600:n*58
      return <path key={i} fill={i%6===1?'var(--signal)':'#101010'}
        d={`M${px} ${py}l${edge<2?w:0} ${edge<2?0:w}L${px+(x-px)*reach} ${py+(y-py)*reach}Z`}/>
    })}
  </svg>
}

const [hitX,hitY]=project(W/2,D/2,TOP)

function Drawer({k,open,active,onPress}:{k:number;open:number;active:boolean;onPress:()=>void}) {
  const [peek,setPeek]=useState(0)
  const w=COL-5, d=3+Math.max(open,peek)*(OPEN-3)
  return <Press label={'Open drawer '+(k+1)+', '+items[k].title} material="plastic" onPress={onPress}
    className="ac-drawer" data-active={active}
    onPointerEnter={()=>setPeek(.1)} onPointerLeave={()=>setPeek(0)} onFocus={()=>setPeek(.1)} onBlur={()=>setPeek(0)}>
    <g><Box x={(k%2)*COL+2.5} y={D} z={floorOf(k)+2} w={w} d={d} h={H-4} r={1.5}
      top={d>12 && <>
        <rect className="ac-well" x={4} y={3} width={w-8} height={d-7}/>
        {[.3,.55,.8].map(v=><path key={v} className="ac-file" d={`M7 ${3+(d-7)*v}H${w-7}`}/>)}
      </>}
      front={<>
        <rect className="ac-tag" x={5} y={4} width={17} height={10}/>
        <text className="ik-label ac-label" x={8.5} y={11.8}>{number(k)}</text>
        <path className="ac-handle" d={`M${w-22} 7v4h15v-4`}/>
      </>}/></g>
  </Press>
}

export default function ArchiveCabinet() {
  const stage=useRef<HTMLDivElement>(null)
  const cabinet=useRef<SVGGElement>(null)
  const figure=useRef<HTMLDivElement>(null)
  const picked=useRef(0), pointed=useRef(-1)
  const wake=useRef<(lift?:boolean)=>void>(()=>{})
  const [view,setView]=useState({drop:0,fall:160,open:items.map(()=>0),active:0})
  const [hit,setHit]=useState({id:0,x:700,y:260})

  useEffect(()=>{
    const section=stage.current!.parentElement!
    const work=document.getElementById('work')!
    const pinned=matchMedia(PINNED), reduced=matchMedia(REDUCED)
    let raf=0, last=0, landed=false, drop=0, shown='', pulled=-1
    let open=items.map(()=>0)

    function strike() {
      const s=stage.current!.getBoundingClientRect(), f=figure.current!.getBoundingClientRect()
      if(f.bottom<0 || f.top>innerHeight) return
      setHit(h=>({id:h.id+1,x:(f.left+f.width/2)/s.right*1000,y:(f.top-s.top+f.height*.3)/s.height*600}))
      window.Sound?.impact(.8)
      cabinet.current!.animate([{transform:'none'},{transform:'scale(1.035,.93)',offset:.25},
        {transform:'scale(.99,1.015)',offset:.6},{transform:'none'}],{duration:300,easing:'ease-out'})
    }
    function tick(now:number) {
      raf=0
      if(!document.body.classList.contains('ready')) return
      const box=section.getBoundingClientRect(), fig=figure.current!.getBoundingClientRect()
      const still=reduced.matches, pin=pinned.matches
      const goal=still ? 1 : clamp((pin ? 1-box.top/work.offsetHeight : (innerHeight-fig.top)/(innerHeight*.6))/.9)
      const place=pin ? Math.min(LAST,Math.floor(clamp(-box.top/(box.height-innerHeight))*items.length)) : picked.current
      const active=pointed.current<0 ? place : pointed.current
      const ease=still ? 1 : 1-Math.exp(-Math.min(50,now-(last||now-16))/110)
      last=now

      drop+=(goal-drop)*ease
      if(!landed && drop>.95 && goal===1) {
        drop=1; landed=true
        if(!still) strike()
      } else if(landed && drop<.6) landed=false
      const target=open.map((_,k)=>Number(landed && k===active)), pull=landed ? active : -1
      if(pull!==pulled) {
        if(!still && fig.bottom>0 && fig.top<innerHeight) {
          if(open[pulled]>.3) window.Sound?.drawer(false)
          if(pull>=0) window.Sound?.drawer(true)
        }
        pulled=pull
      }
      open=open.map((v,k)=>Math.abs(target[k]-v)<.002 ? target[k] : v+(target[k]-v)*ease)

      const scale=figure.current!.querySelector('svg')!.getScreenCTM()?.a || 1
      const from=work.getBoundingClientRect()
      const fall=pin ? (fig.top+fig.height*.25-from.top-from.height/2)/scale : 160
      // Most of the page scrolls past with the cabinet unchanged, so only draw it when it differs.
      const next=[drop>.15 && drop,drop>.15 && drop<1 && Math.round(fall),active,...open].join()
      if(next!==shown) {shown=next;setView({drop,fall,open,active})}
      if(Math.abs(goal-drop)>.002 || open.some((v,k)=>v!==target[k])) raf=requestAnimationFrame(tick)
      else last=0
    }
    wake.current=lift=>{
      if(lift) {drop=.5;landed=false}
      raf||=requestAnimationFrame(tick)
    }
    const run=(e?:Event)=>{
      if(e?.type==='scroll' && pinned.matches) pointed.current=-1
      wake.current()
    }
    // splash:done fires just before the page is shown, so wait one frame via rAF.
    const events=['scroll','resize','splash:done']
    events.forEach(name=>window.addEventListener(name,run,{passive:true}))
    pinned.addEventListener('change',run)
    reduced.addEventListener('change',run)
    return ()=>{
      cancelAnimationFrame(raf)
      events.forEach(name=>window.removeEventListener(name,run))
      pinned.removeEventListener('change',run)
      reduced.removeEventListener('change',run)
    }
  },[])

  function show(k:number) {
    picked.current=k
    pointed.current=-1
    if(matchMedia(PINNED).matches) {
      const section=stage.current!.parentElement!
      window.scrollTo({top:section.offsetTop+(section.offsetHeight-innerHeight)*(k+.5)/items.length})
    }
    wake.current()
  }
  // Real mouse movement only, so a resting cursor never overrides the scroll.
  const point=(k:number)=>{pointed.current=k;wake.current()}
  const lift=(1-view.drop**2)*view.fall
  const still=useStill()
  const box=<g className="ac-cobalt"><Box {...parcel} r={2} top={<path className="ac-tape" d="M0 19H42"/>}
    front={<text className="ik-label ac-stamp" x={8} y={17}>PY</text>}/></g>

  return <div className="ac-stage" ref={stage}>
    {hit.id>0 && <Rays key={hit.id} x={hit.x} y={hit.y}/>}
    <div className="ac-copy">
      <h2><Decoded text="Archive"/></h2>
      <p className="ac-intro">More things I have worked on.</p>
      <ol className="ac-list">
        {items.map((item,k)=><li key={item.title} data-active={k===view.active}>
          <a href={item.href} onPointerMove={e=>e.pointerType==='mouse'&&(e.movementX||e.movementY)&&point(k)} onPointerLeave={e=>pointed.current===k && e.currentTarget!==document.activeElement && point(-1)}
            onFocus={()=>point(k)} onBlur={()=>point(-1)}>
            <span className="meta">{number(k)}</span>
            <strong>{item.title}</strong>
            <span className="ac-text">{item.text}</span>
            <span className="ac-kind">{!item.href ? 'Private' : item.href.startsWith('https://github.com/') ? 'Code' : 'Site'}</span>
            {item.href && <svg aria-hidden="true"><use href="#arrow"/></svg>}
          </a>
        </li>)}
      </ol>
    </div>
    <div className="ac-figure" ref={figure}>
      <Plate className="ac-plate" credit={false} aspect={.9} pad={.02}
        fit={[base,{x:0,y:0,z:0,w:W,d:D,h:TOP+parcel.h}]}
        hint={still ? 'Open a drawer' : 'Press the parcel'} readout={number(view.active)+' / '+items.length+' · '+items[view.active].title}
        label="Filing cabinet with ten drawers. Each drawer holds one archived project.">
        {hit.id>0 && <g key={'burst'+hit.id} transform={`translate(${hitX} ${hitY}) scale(.62)`}>
          <g className="ac-burst"><Star/></g>
        </g>}
        <g ref={cabinet} className="ac-cabinet">
          <Box {...base} r={6} top={<rect className="ik-detail" x={5} y={5} width={base.w-10} height={base.d-10} rx={3}/>}/>
          {[4,3,2,1,0].map(row=><g key={row}>
            <Box x={0} y={0} z={FLOOR+(ROWS-1-row)*H} w={W} d={D} h={H} r={2}
              side={[7,11,15].map(v=><path key={v} className="ik-line" d={`M40 ${v}h14`}/>)}/>
            {[row*2,row*2+1].map(k=><Drawer key={k} k={k} open={view.open[k]} active={k===view.active} onPress={()=>show(k)}/>)}
          </g>)}
        </g>
        {/* Out of sight until the laptop has scrolled on, so it never covers the screen. */}
        <g opacity={clamp((view.drop-.15)*8)} pointerEvents={view.drop>.15 ? undefined : 'none'} transform={`translate(0 ${-lift})`}>
          {still ? box : <Press label="Drop the parcel again" material="plastic" onPress={()=>wake.current(true)} className="ac-parcel">{box}</Press>}
        </g>
        {items.map((item,k)=>view.open[k]>.35 && <Icon key={item.title} k={k} form={clamp((view.open[k]-.35)/.65)}/>)}
        {hit.id>0 && <g key={'smoke'+hit.id} transform={`translate(${hitX} ${hitY})`}>
          <g className="ac-smoke">
            <use href="#cloud" transform="translate(-86 22) rotate(-8) scale(.5)"/>
            <use href="#cloud" transform="translate(30 14) rotate(10) scale(.46)"/>
            <use href="#chip" transform="translate(74 -46) rotate(25) scale(.7)"/>
            <use href="#chip" transform="translate(-70 -38) rotate(-22) scale(.55)"/>
          </g>
        </g>}
      </Plate>
    </div>
  </div>
}
