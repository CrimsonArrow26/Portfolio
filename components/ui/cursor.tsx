import {useEffect,useRef,useState} from 'react'
import {motion,useMotionValue,useSpring} from 'framer-motion'
import './cursor.css'

const FINE='(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)'
const TARGET='a,button,summary,[role=button]:not([aria-disabled=true])'
const NATIVE='input,textarea,select,[contenteditable],.game'
const SPRING={stiffness:700,damping:38,mass:.7}
const SNAP={type:'spring',stiffness:600,damping:24} as const

// The square is locked to the pointer. Only its shadow and brackets trail behind.
export default function Cursor() {
  const [view,setView]=useState({on:false,over:false,down:false})
  const shown=useRef(false)
  const x=useMotionValue(0), y=useMotionValue(0)
  const sx=useSpring(x,SPRING), sy=useSpring(y,SPRING)

  useEffect(()=>{
    const fine=matchMedia(FINE)
    const set=(next:Partial<typeof view>)=>setView(old=>
      Object.entries(next).every(([key,value])=>old[key as keyof typeof old]===value) ? old : {...old,...next})
    function show(on:boolean) {
      shown.current=on
      document.body.classList.toggle('has-cursor',on)
      set({on})
    }
    function look(target:EventTarget|null) {
      const on=target instanceof Element && !target.closest(NATIVE)
      if(on!==shown.current) {
        show(on)
        if(on) {sx.jump(x.get());sy.jump(y.get())}
      }
      set({over:on && !!(target as Element).closest(TARGET)})
    }
    function move(e:PointerEvent) {
      if(!fine.matches || e.pointerType!=='mouse') return hide()
      x.set(e.clientX)
      y.set(e.clientY)
      look(e.target)
    }
    // The page can move under a still mouse.
    const scrolled=()=>{if(shown.current) look(document.elementFromPoint(x.get(),y.get()))}
    const hide=()=>{if(shown.current) show(false)}
    const down=()=>set({down:true}), up=()=>set({down:false})
    const events:[EventTarget,string,EventListener][]=[
      [window,'pointermove',move as EventListener],[window,'pointerdown',down],[window,'pointerup',up],
      [window,'pointercancel',up],[window,'blur',hide],[window,'scroll',scrolled],
      [document.documentElement,'pointerleave',hide],[fine,'change',hide],
    ]
    events.forEach(([target,name,run])=>target.addEventListener(name,run,{passive:true}))
    return ()=>{
      hide()
      events.forEach(([target,name,run])=>target.removeEventListener(name,run))
    }
  },[])

  return <div id="cursor" aria-hidden="true" data-on={view.on} data-over={view.over}>
    <motion.i style={{x:sx,y:sy}}>
      <motion.b className="cur-shadow" animate={{scale:view.over ? 0 : 1,x:view.down ? -3 : 0,y:view.down ? -3 : 0}} transition={SNAP}/>
      <motion.svg className="cur-frame" viewBox="0 0 40 40" initial={false}
        animate={{scale:view.over ? (view.down ? .7 : 1) : .3,opacity:view.over ? 1 : 0}} transition={SNAP}>
        {['cur-halo','cur-line'].map(name=><path key={name} className={name} d="M4 13V4h9M27 4h9v9M36 27v9h-9M13 36H4v-9"/>)}
      </motion.svg>
    </motion.i>
    <motion.i style={{x,y}}>
      <motion.b className="cur-dot" animate={{scale:view.down ? .6 : view.over ? .55 : 1}} transition={SNAP}/>
    </motion.i>
  </div>
}
