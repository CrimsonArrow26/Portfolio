import {useEffect,useRef,useState} from 'react'
import {motion,useMotionValue,useSpring,useTransform} from 'framer-motion'
import './cursor.css'

const FINE='(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)'
const TARGET='a,button,[role=button]:not([aria-disabled=true])'
const NATIVE='input,textarea,select,[contenteditable],.game'
const WORD='.bar a,.bar button,#replay,.out,.project-row,.ac-list a[href],#py-footer a,#py-footer button'
const FILLED='.brand,.contact,.resume,[aria-current],.mail,.copy-mail,.top'
const SIZE=32
const SPRING={stiffness:700,damping:38,mass:.7}
const SNAP={type:'spring',stiffness:600,damping:24} as const

// The word itself, or the whole control where it is a logo or a filled box.
function wordBox(control:Element) {
  if(control.matches(FILLED)) return control.getBoundingClientRect()
  const boxes=[...(control.querySelector('strong,.dir-link-name') ?? control).childNodes].flatMap(node=>{
    if(node instanceof Element && node.matches('.nav-burst')) return []
    const range=document.createRange()
    range.selectNode(node)
    const box=range.getBoundingClientRect()
    return box.width ? [box] : []
  })
  if(!boxes.length) return control.getBoundingClientRect()
  const left=Math.min(...boxes.map(b=>b.left)), top=Math.min(...boxes.map(b=>b.top))
  return new DOMRect(left,top,Math.max(...boxes.map(b=>b.right))-left,Math.max(...boxes.map(b=>b.bottom))-top)
}

// The square is locked to the pointer. Its shadow and brackets trail behind,
// and over a title or text button the brackets close around the words instead.
export default function Cursor() {
  const [view,setView]=useState({on:false,over:false,down:false})
  const shown=useRef(false)
  const x=useMotionValue(0), y=useMotionValue(0)
  const sx=useSpring(x,SPRING), sy=useSpring(y,SPRING)
  const fx=useSpring(0,SPRING), fy=useSpring(0,SPRING), fw=useSpring(SIZE,SPRING), fh=useSpring(SIZE,SPRING)
  const corners=useTransform(()=>{
    const w=fw.get()/2, h=fh.get()/2, c=Math.min(9,h*.6)
    return `M${-w} ${c-h}V${-h}H${c-w}M${w-c} ${-h}H${w}V${c-h}M${w} ${h-c}V${h}H${w-c}M${c-w} ${h}H${-w}V${h-c}`
  })

  useEffect(()=>{
    const fine=matchMedia(FINE)
    let word:Element|null=null, frame=0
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
        if(on) {sx.jump(x.get());sy.jump(y.get());fx.jump(x.get());fy.jump(y.get())}
      }
      word=on ? (target as Element).closest(WORD) : null
      fit()
      if(word && !frame) frame=requestAnimationFrame(follow)
      set({over:on && !!(target as Element).closest(TARGET)})
    }
    function fit() {
      const box=word?.isConnected ? wordBox(word) : null
      fx.set(box ? box.x+box.width/2 : x.get())
      fy.set(box ? box.y+box.height/2 : y.get())
      fw.set(box ? box.width+14 : SIZE)
      fh.set(box ? box.height+10 : SIZE)
    }
    // Titles slide and rows open under the brackets, so keep measuring while one is held.
    function follow() {
      frame=0
      if(!word) return
      fit()
      frame=requestAnimationFrame(follow)
    }
    function move(e:PointerEvent) {
      if(!fine.matches || e.pointerType!=='mouse') return hide()
      x.set(e.clientX)
      y.set(e.clientY)
      look(e.target)
    }
    // The page can move under a still mouse.
    const scrolled=()=>{if(shown.current) look(document.elementFromPoint(x.get(),y.get()))}
    const hide=()=>{word=null;if(shown.current) show(false)}
    const down=()=>set({down:true}), up=()=>set({down:false})
    const events:[EventTarget,string,EventListener][]=[
      [window,'pointermove',move as EventListener],[window,'pointerdown',down],[window,'pointerup',up],
      [window,'pointercancel',up],[window,'blur',hide],[window,'scroll',scrolled],
      [document.documentElement,'pointerleave',hide],[fine,'change',hide],
    ]
    events.forEach(([target,name,run])=>target.addEventListener(name,run,{passive:true}))
    return ()=>{
      hide()
      cancelAnimationFrame(frame)
      events.forEach(([target,name,run])=>target.removeEventListener(name,run))
    }
  },[])

  return <div id="cursor" aria-hidden="true" data-on={view.on} data-over={view.over}>
    <motion.i style={{x:sx,y:sy}}>
      <motion.b className="cur-shadow" animate={{scale:view.over ? 0 : 1,x:view.down ? -3 : 0,y:view.down ? -3 : 0}} transition={SNAP}/>
    </motion.i>
    <motion.i style={{x:fx,y:fy}}>
      <motion.svg className="cur-frame" viewBox="-20 -20 40 40" initial={false}
        animate={{scale:view.over ? (view.down ? .85 : 1) : .3,opacity:view.over ? 1 : 0}} transition={SNAP}>
        {['cur-halo','cur-line'].map(name=><motion.path key={name} className={name} d={corners}/>)}
      </motion.svg>
    </motion.i>
    <motion.i style={{x,y}}>
      <motion.b className="cur-dot" animate={{scale:view.down ? .6 : view.over ? .55 : 1}} transition={SNAP}/>
    </motion.i>
  </div>
}
