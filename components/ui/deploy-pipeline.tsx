// Adapted from Deploy Pipeline by @aadilghani1 on 21st.dev.
import {useEffect,useRef,useState} from 'react'
import {Box,Cursor,curve,Glow,Plate,Press,path,playSound,Ripple,Signal,useDemoTap,type Vec3} from 'react-isokit'
import {Callout} from 'react-isokit/drafting'
import {useStill} from './use-still'
import 'react-isokit/styles.css'
import './deploy-pipeline.css'

const base={x:0,y:0,z:0,w:184,d:116,h:8}
const stage={y:12,z:8,w:44,d:34,h:46}
const deploy={x:12,y:66,z:8,w:78,d:36,h:7}
const back={x:104,y:70,z:8,w:68,d:28,h:6}
const labels=['BUILD','TEST','SHIP']
const hashes=['c07e1d','9b4a2f','a1f9c3','5e8d70','f2b61a','7c3e94','e41b08','3d9f6c']
const cables=[47,107].map(x=>curve([x,29,57],[x+7,29,70],[x+23,29,70],[x+30,29,57],32))
const traces:Vec3[][]=[[[72,66,8],[72,56,8],[32,56,8],[32,46,8]],[[116,70,8],[116,56,8],[152,56,8],[152,46,8]]]
const undo='M5.5 1.2H2.4a2 2 0 0 0 0 4h4.2M3.6 0L2.4 1.2l1.2 1.2'
const version=(n:number)=>'v1.4.'+n
type Kind='idle'|'deploy'|'rollback'|'oldest'
const times={idle:[],deploy:[280,640,960,1320,1640,2000],rollback:[300],oldest:[]}

function TopMark({i}:{i:number}) {
  return <g transform="translate(22 17)">
    {i===0 ? <>
      <circle className="ik-well" r={8}/>
      <g className="fan ik-loop">{[0,90,180,270].map(a=>
        <path key={a} className="ik-line ik-thick" d="M1.8 .6Q4.4-2.8 6.9-1.4" transform={'rotate('+a+')'}/>)}</g>
      <circle className="ik-face ik-top" r={2}/>
    </> : i===1 ? <>
      <circle className="ik-line" r={7.5}/>
      <path className="ik-line ik-thick" d="M-4 0l3 3 5-6"/>
    </> : <path className="ik-line ik-thick" d="M-6.5 1v5.5h13V1M0 3.5v-10M-3.5-3L0-6.5 3.5-3"/>}
  </g>
}

export default function DeployPipeline(){
  const [run,setRun]=useState({id:0,kind:'idle' as Kind,step:0,from:1,to:1})
  const timers=useRef<number[]>([])
  const stop=useRef<()=>void>(()=>{})
  function clear(){
    timers.current.forEach(t=>window.clearTimeout(t))
    timers.current=[]
    stop.current()
  }
  useEffect(()=>clear,[])
  const busy=run.step<times[run.kind].length
  const rolling=run.kind==='rollback'
  const live=busy?run.from:run.to
  const reduced=useStill()
  // Motion turned off in the middle of a run: it has arrived.
  useEffect(()=>{
    if(!reduced) return
    clear()
    setRun(r=>({...r,step:times[r.kind].length}))
  },[reduced])
  function start(kind:Kind,to:number,audible=true){
    clear()
    const id=run.id+1
    const steps=times[kind]
    setRun({id,kind,from:live,to,step:reduced?steps.length:0})
    if(reduced) return
    if(audible&&kind==='rollback') stop.current=playSound('whoosh')
    timers.current=steps.map((time,i)=>window.setTimeout(()=>{
      setRun(r=>r.id===id?{...r,step:i+1}:r)
      if(!audible) return
      stop.current()
      if(kind==='rollback'||i===5) stop.current=playSound('relay')
      else if(i===0) stop.current=playSound('motor',{duration:.36})
      else if(i%2===0) stop.current=playSound('process')
    },time))
    if(audible&&kind==='deploy') timers.current.push(window.setTimeout(()=>playSound('success'),2070))
  }
  const demo=useDemoTap(()=>{if(run.kind==='idle'&&!reduced) start('deploy',live+1,false)},{delay:800})
  const rollback=()=>{
    demo.dismiss()
    if(busy) start('rollback',live)
    else if(live>0) start('rollback',live-1)
    else start('oldest',0,false)
  }
  const state=busy?(rolling?'rolling back':'deploying · '+labels[Math.floor(run.step/2)]):
    (run.kind==='oldest'?'nothing older':rolling?'rolled back':run.kind==='idle'?'prod':'live')+' · '+version(live)
  return <Plate {...demo.plate} className="pipeline" credit={false}
    fit={[base,{x:10,y:12,z:0,w:164,d:34,h:70}]} aspect={1.3} pad={.045}
    hint={run.kind==='idle'?'Press deploy':'Deploy or roll back'}
    readout={<span role="status">{state}</span>}
    label="Deployment simulation. Build, test and ship a version or roll back.">
    <g ref={demo.ref}>
      <Box {...base} r={8} top={<>
        {traces.map((t,i)=><path key={i} className="ik-detail" d={'M'+t.map(([x,y])=>x+' '+y).join('L')}/>)}
        {[[6,6],[178,6],[178,110],[6,110]].map(([x,y])=>
          <circle key={x+'-'+y} className="ik-line" cx={x} cy={y} r={1.8}/>)}
      </>} front={Array.from({length:8},(_,k)=><path key={k} className="ik-line" d={'M'+(144+k*3.4)+' 2.5v3'}/>)}/>
      {labels.map((name,i)=>{
        const x=10+60*i,ship=i===2
        const running=run.kind==='deploy'&&run.step===2*i+1
        const ok=ship || (run.kind==='deploy'&&run.step>=2*i+2)
        const lit=running||ship&&!busy
        return <g key={name} className={'module module-'+i} data-busy={running}>
          <Box x={x} {...stage} r={4} top={<TopMark i={i}/>} front={<>
            <rect className="ik-screen" x={4} y={4} width={36} height={20} rx={2}/>
            <g key={run.id+'-'+run.step} className="ik-enter">
              <text className="ik-screen-text" x={7} y={11} fontSize={5.8}>{ship?'prod':i?'24 tests':'#'+hashes[run.to%8]}</text>
              {running ? [0,1,2].map(n=><rect key={n} className="pip ik-loop" x={8+n*5} y={16} width={3} height={3} style={{animationDelay:n*.09+'s'}}/>) :
                <text className="ik-screen-text" x={7} y={21} fontSize={7}>{ship?version(run.kind==='deploy'?run.to:live):ok?'✓ ok':'idle'}</text>}
            </g>
            <Glow on={lit}><circle cx={7} cy={30} r={2.2} fill={lit?'var(--signal)':ok?'#191919':'#b6b3a8'}/></Glow>
            <text className="ik-label stage-label" x={12} y={32.5}>{name}</text>
            {ship&&<path className="ik-line" d={rolling?undo:'M0 3h7'} transform="translate(31 27)"/>}
            {Array.from({length:10},(_,k)=><path key={k} className="ik-line" d={'M'+(6+k*3.6)+' 37.5v4.5'}/>)}
          </>} side={<>
            {[4,8,12].map(v=><path key={v} className="ik-line" d={'M'+v+' 10v26'}/>)}
            {ship&&<rect className="ik-well" x={20} y={20} width={8} height={6}/>}
          </>}/>
          {i>0&&<Box x={x+4} y={26} z={54} w={6} d={6} h={3} r={1.5}/>}
          {!ship&&<Box x={x+34} y={26} z={54} w={6} d={6} h={3} r={1.5}/>}
        </g>
      })}
      {cables.map((points,i)=><g key={i} className="wire">
        <path className="ik-line" d={path(points)}/>
        {run.kind==='deploy'&&run.step>=i*2+2&&<Signal key={run.id} points={points} duration={320}/>}
      </g>)}
      {busy&&<Signal key={run.id} points={traces[rolling?1:0]} duration={280}/>}
      {run.kind==='idle'&&!reduced&&demo.phase==='waiting'&&<Ripple {...deploy} r={6}/>}
      <Press label={'Deploy '+version(live+1)} material="plastic" disabled={busy}
        onPress={()=>{demo.dismiss();start('deploy',live+1)}} className="deploy-key" data-hot={run.kind==='idle'}>
        <g><Box {...deploy} r={5} top={<>
          <text className="ik-label" x={10} y={21}>DEPLOY</text>
          <path className="ik-line ik-thick" d="M56 18h12m-5-5 5 5-5 5"/>
        </>}/></g>
      </Press>
      <Press label="Roll back to the previous version" className="back-key" material="plastic" onPress={rollback}>
        <g><Box {...back} r={4} top={<>
          <path className="ik-line ik-thick" d={undo} transform="translate(8 10) scale(1.3)"/>
          <text className="ik-label back-label" x={20} y={17}>ROLLBACK</text>
        </>}/></g>
      </Press>
      <Callout at={[174,46,54]} dx={19} dy={-23} label={version(live)}/>
      {!reduced&&<Cursor at={[51,84,15]} phase={demo.phase}/>}
    </g>
  </Plate>
}

