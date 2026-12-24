// Dark-mode isometric sequel to DeployPipeline: Signal Relay — Pune Node (18.52N 73.85E).
import {useEffect,useRef,useState} from 'react'
import {Box,Cursor,curve,Glow,Plate,Press,path,playSound,project,Ripple,Signal,useDemoTap,type Vec3} from 'react-isokit'
import {Callout} from 'react-isokit/drafting'
import 'react-isokit/styles.css'
import './footer-beacon.css'

const base={x:0,y:0,z:0,w:176,d:108,h:7}
const pyNode={x:10,y:12,z:7,w:46,d:34,h:38}
const puneTower={x:70,y:12,z:7,w:38,d:34,h:46}
const replyNode={x:122,y:12,z:7,w:44,d:34,h:38}
const pingKey={x:14,y:62,z:7,w:80,d:34,h:8}
const coordPlate={x:108,y:66,z:7,w:54,d:26,h:5}

const cablePyPune=curve([53,29,48],[58,29,64],[67,29,67],[73,29,56],32)
const cablePuneReply=curve([105,29,56],[111,29,67],[120,29,64],[125,29,48],32)
const tracePingPy:Vec3[]=[[54,62,7],[54,54,7],[33,54,7],[33,46,7]]
const traceReplyCoord:Vec3[]=[[144,46,7],[144,56,7],[135,56,7],[135,66,7]]

const mastBase:Vec3=[89,29,57]
const mastTip:Vec3=[89,29,85]
const mastBeacon:Vec3=[89,29,86]

type Phase='idle'|'sending'|'routing'|'ack'
type RelayState={id:number;phase:Phase;hop:0|1|2;count:number}

const seq=(n:number)=>String(n).padStart(2,'0')
const poly=(pts:readonly Vec3[])=>'M'+pts.map(([x,y])=>x+' '+y).join('L')

export default function FooterBeacon(){
  const [relay,setRelay]=useState<RelayState>({id:0,phase:'idle',hop:0,count:0})
  const timers=useRef<number[]>([])
  const stopSound=useRef<()=>void>(()=>{})
  const idRef=useRef(0)

  function clearTimers(){
    timers.current.forEach(t=>window.clearTimeout(t))
    timers.current=[]
    stopSound.current()
  }

  useEffect(()=>clearTimers,[])

  const reduced=typeof window!=='undefined'&&window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const busy=relay.phase==='sending'||relay.phase==='routing'
  const acked=relay.phase==='ack'
  const beaconLit=busy||acked

  function triggerPing(audible=true){
    if(busy) return
    clearTimers()
    const id=idRef.current+1
    idRef.current=id
    if(reduced){
      setRelay(prev=>({id,phase:'ack',hop:2,count:prev.count+1}))
      return
    }
    setRelay(prev=>({id,phase:'sending',hop:0,count:prev.count}))
    if(audible) stopSound.current=playSound('relay')

    const t1=window.setTimeout(()=>{
      setRelay(prev=>prev.id===id?{...prev,phase:'routing',hop:1}:prev)
      if(audible){
        stopSound.current()
        stopSound.current=playSound('relay')
      }
    },480)

    const t2=window.setTimeout(()=>{
      setRelay(prev=>prev.id===id?{...prev,phase:'routing',hop:2}:prev)
    },940)

    const t3=window.setTimeout(()=>{
      setRelay(prev=>prev.id===id?{id,phase:'ack',hop:2,count:prev.count+1}:prev)
      if(audible){
        stopSound.current()
        playSound('success')
      }
    },1400)

    timers.current=[t1,t2,t3]
  }

  const demo=useDemoTap(()=>{if(relay.phase==='idle'&&!reduced) triggerPing(false)},{delay:700})

  const status=relay.phase==='sending'
    ?'sending'
    :relay.phase==='routing'
      ?'routing'
      :relay.phase==='ack'
        ?'ack · 18.52N'
        :'ready · 18.52N'

  const [bx,by]=project(mastBeacon[0],mastBeacon[1],mastBeacon[2])

  const pyBusy=relay.phase==='sending'
  const puneBusy=relay.phase==='routing'
  const replyLit=acked

  return <Plate
    {...demo.plate}
    className="footer-beacon"
    theme="dark"
    credit={false}
    fit={[base,{x:10,y:12,z:0,w:156,d:34,h:92}]}
    aspect={1.38}
    pad={.05}
    hint={relay.phase==='idle'?'Press ping':'Relay active'}
    readout={<span role="status">{status}</span>}
    label="Signal relay simulation for Pune node at 18.52N 73.85E. Press ping to send a test packet."
  >
    <g ref={demo.ref}>
      {/* Baseplate */}
      <Box
        {...base}
        r={8}
        top={<>
          <path className="ik-detail pcb-trace" data-active={pyBusy} d={poly(tracePingPy)}/>
          <path className="ik-detail pcb-trace" data-active={acked} d={poly(traceReplyCoord)}/>
          {[[6,6],[170,6],[170,102],[6,102]].map(([x,y])=>
            <circle key={x+'-'+y} className="ik-line" cx={x} cy={y} r={1.6}/>)}
        </>}
        front={Array.from({length:7},(_,k)=>
          <path key={k} className="ik-line" d={'M'+(138+k*3.6)+' 2v3'}/>)}
      />

      {/* Module 0: PY terminal sender */}
      <g className="module module-py" data-busy={pyBusy}>
        <Box
          {...pyNode}
          r={4}
          top={<g transform="translate(23 17)">
            <rect className="ik-well" x={-9} y={-7} width={18} height={14} rx={1.5}/>
            <path className="ik-line ik-thick" d="M-5-2.5l3.5 2.5-3.5 2.5M.5 2.5h4.5"/>
          </g>}
          front={<>
            <rect className="ik-screen" x={4} y={4} width={38} height={19} rx={2}/>
            <g key={'py-'+relay.id+'-'+relay.phase} className="ik-enter">
              <text className="ik-screen-text" x={7} y={11} fontSize={5.4}>{pyBusy?'tx...':'node'}</text>
              {pyBusy
                ?[0,1,2].map(n=><rect key={n} className="pip ik-loop" x={8+n*5.2} y={15.5} width={3} height={3} style={{animationDelay:n*.09+'s'}}/>)
                :<text className="ik-screen-text" x={7} y={20} fontSize={6.8}>{relay.count>0?'sent':'ready'}</text>}
            </g>
            <Glow on={pyBusy||puneBusy}>
              <circle cx={7.5} cy={28} r={2.1} fill={pyBusy||puneBusy?'var(--signal)':acked?'#dad8d0':'rgba(218,216,208,.28)'}/>
            </Glow>
            <text className="ik-label node-label" x={13} y={30.4}>PY</text>
            {Array.from({length:8},(_,k)=>
              <path key={k} className="ik-line" d={'M'+(7+k*4.4)+' 33.5v2.8'}/>)}
          </>}
        />
        <Box x={50} y={26} z={45} w={6} d={6} h={3} r={1.5}/>
      </g>

      {/* Module 1: PUNE relay tower + vertical antenna mast */}
      <g className="module module-pune" data-busy={puneBusy}>
        <Box
          {...puneTower}
          r={4}
          top={<g transform="translate(19 17)">
            <circle className="ik-well" r={9.5}/>
            <circle className="ik-line" r={5.5}/>
            <path className="ik-detail" d="M-11 0h22M0-11v22"/>
          </g>}
          front={<>
            <rect className="ik-screen" x={4} y={4} width={30} height={19} rx={2}/>
            <g key={'pune-'+relay.id+'-'+relay.phase} className="ik-enter">
              <text className="ik-screen-text" x={6.5} y={11} fontSize={5}>{puneBusy?'hop '+relay.hop:'18.52N'}</text>
              {puneBusy
                ?[0,1,2].map(n=><rect key={n} className="pip ik-loop" x={7.5+n*5} y={15.5} width={3} height={3} style={{animationDelay:n*.09+'s'}}/>)
                :<text className="ik-screen-text" x={6.5} y={20} fontSize={5.8}>{acked?'relay ok':'73.85E'}</text>}
            </g>
            <Glow on={beaconLit}>
              <circle cx={7.5} cy={28.5} r={2.1} fill={beaconLit?'var(--signal)':'rgba(218,216,208,.28)'}/>
            </Glow>
            <text className="ik-label node-label" x={12.5} y={30.8}>PUNE</text>
            {Array.from({length:7},(_,k)=>
              <path key={k} className="ik-line" d={'M'+(6+k*4.2)+' 36.5v5'}/>)}
          </>}
          side={[6,11,16].map(v=>
            <path key={v} className="ik-line" d={'M'+v+' 12v24'}/>)}
        />
        <Box x={70} y={26} z={53} w={6} d={6} h={3} r={1.5}/>
        <Box x={102} y={26} z={53} w={6} d={6} h={3} r={1.5}/>
        {/* Antenna mast collar, slender vertical shaft, cross-braces & cobalt beacon */}
        <Box x={85} y={25} z={53} w={8} d={8} h={4} r={1.5}/>
        <path className="mast-line" d={path([mastBase,mastTip])}/>
        <path className="mast-brace" d={path([[86,29,67],[92,29,67]])}/>
        <path className="mast-brace" d={path([[87,29,76],[91,29,76]])}/>
        <g transform={'translate('+bx+' '+by+')'}>
          <circle className="beacon-ring" data-active={busy} r={7.5}/>
          <Glow on={beaconLit}>
            <circle
              className="beacon-core"
              r={2.8}
              fill={beaconLit?'var(--signal)':'rgba(218,216,208,.45)'}
              stroke="#fffdf3"
              strokeWidth={.75}
            />
          </Glow>
        </g>
      </g>

      {/* Module 2: REPLY inbox receiver */}
      <g className="module module-reply" data-busy={relay.phase==='routing'&&relay.hop===2}>
        <Box
          {...replyNode}
          r={4}
          top={<g transform="translate(22 17)">
            <path className="ik-line ik-thick" d="M-7 1v5h14V1M0-6.5V2.5M-3.5-1 0 2.5 3.5-1"/>
          </g>}
          front={<>
            <rect className="ik-screen" x={4} y={4} width={36} height={19} rx={2}/>
            <g key={'reply-'+relay.id+'-'+relay.phase+'-'+relay.count} className="ik-enter">
              <text className="ik-screen-text" x={7} y={11} fontSize={5.4}>{acked?'ack':'rx'}</text>
              {relay.phase==='routing'&&relay.hop===2
                ?[0,1,2].map(n=><rect key={n} className="pip ik-loop" x={8+n*5.2} y={15.5} width={3} height={3} style={{animationDelay:n*.09+'s'}}/>)
                :<text className="ik-screen-text" x={7} y={20} fontSize={7.2}>{'#'+seq(relay.count)}</text>}
            </g>
            <Glow on={acked}>
              <circle cx={7.5} cy={28} r={2.1} fill={acked?'var(--signal)':'rgba(218,216,208,.28)'}/>
            </Glow>
            <text className="ik-label node-label" x={13} y={30.4}>REPLY</text>
            {Array.from({length:8},(_,k)=>
              <path key={k} className="ik-line" d={'M'+(6.5+k*4.3)+' 33.5v2.8'}/>)}
          </>}
          side={<>
            {[6,11].map(v=><path key={v} className="ik-line" d={'M'+v+' 10v20'}/>)}
            <rect className="ik-well" x={19} y={18} width={8} height={6}/>
          </>}
        />
        <Box x={122} y={26} z={45} w={6} d={6} h={3} r={1.5}/>
      </g>

      {/* Curved isometric relay cables */}
      <g className="wire">
        <path className="ik-line" d={path(cablePyPune)}/>
        {relay.phase==='routing'&&relay.hop>=1&&
          <Signal key={'c1-'+relay.id} points={cablePyPune} duration={420}/>}
      </g>
      <g className="wire">
        <path className="ik-line" d={path(cablePuneReply)}/>
        {relay.phase==='routing'&&relay.hop>=2&&
          <Signal key={'c2-'+relay.id} points={cablePuneReply} duration={420}/>}
      </g>

      {/* Flat PCB trace pulses */}
      {pyBusy&&<Signal key={'t1-'+relay.id} points={tracePingPy} duration={360}/>}
      {acked&&<Signal key={'t2-'+relay.id} points={traceReplyCoord} duration={360}/>}

      {/* Idle ripple around the PING key */}
      {relay.phase==='idle'&&!reduced&&demo.phase==='waiting'&&<Ripple {...pingKey} r={6}/>}

      {/* Front pressable PING key */}
      <Press
        label="Send a test ping from Pune node"
        material="plastic"
        disabled={busy}
        onPress={()=>{demo.dismiss();triggerPing(true)}}
        className="ping-key"
        data-hot={relay.phase==='idle'}
      >
        <g>
          <Box
            {...pingKey}
            r={5}
            top={<>
              <text className="ik-label" x={12} y={20.5}>PING</text>
              <path className="ik-line ik-thick" d="M53 17h14m-5-5 5 5-5 5"/>
            </>}
          />
        </g>
      </Press>

      {/* Static coordinate badge on front-right baseplate */}
      <Box
        {...coordPlate}
        className="coord-plate"
        r={3}
        top={<>
          <Glow on={beaconLit}>
            <circle cx={9} cy={13} r={2} fill={beaconLit?'var(--signal)':'rgba(218,216,208,.4)'}/>
          </Glow>
          <text className="coord-label" x={15} y={11.5}>IN · IST</text>
          <text className="coord-label" x={15} y={19.5}>#{seq(relay.count)}</text>
        </>}
      />

      <Callout at={mastBeacon} dx={18} dy={-10} label={acked?'ack #'+seq(relay.count):'18.52N'}/>
      {!reduced&&<Cursor at={[54,79,16]} phase={demo.phase}/>}
    </g>
  </Plate>
}
