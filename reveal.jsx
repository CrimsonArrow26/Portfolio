import {createRoot} from 'react-dom/client'
import {animate, hover, inView, press, scroll, stagger} from 'framer-motion'
import BlurText from './BlurText'
import DeployPipeline from './components/ui/deploy-pipeline'
import DeskGlobe from './components/ui/desk-globe'
import ArchiveCabinet from './components/ui/archive-cabinet'
import Cursor from './components/ui/cursor'
import './Impact'
import './journey'
const rows = [...document.querySelectorAll('.name')]
const roots = rows.map(row => createRoot(row.querySelector('.tail')))
const rig = document.getElementById('rig')
const machine = createRoot(rig)
const slogan = createRoot(document.querySelector('.slogan-copy'))
const launch = document.querySelector('.launch')
const dock = document.querySelector('.dock')
const locationStamp = document.querySelector('.br')
const actions = document.querySelector('.hero-actions')
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
// Mounted early so the section has its full height before hash links resolve.
createRoot(document.getElementById('archive')).render(<ArchiveCabinet/>)
createRoot(document.body.appendChild(document.createElement('div'))).render(<Cursor/>)
let origin, destination, distance
function positionMachine() {
  if (!origin) return
  const p = reducedMotion.matches ? 0 : Math.min(1, Math.max(0, scrollY / distance))
  const lift = Math.sin(Math.PI*p)**2
  const stacked = origin.x < origin.width
  const x = origin.x + (destination.x-origin.x)*p - lift*origin.width*(stacked ? .012 : .055)
  const y = origin.y + (destination.y-origin.y)*p
  rig.style.transform = `translate3d(${Math.round(x)}px,${Math.round(y)}px,0) rotate(${-5*lift}deg)`
  rig.style.setProperty('--lift', lift)
  locationStamp.style.opacity = Math.max(0,1-p*6)
  actions.style.opacity = stacked ? Math.max(0,1-p*7) : 1
  actions.inert = stacked && p>=1/7
}
function measureMachine() {
  if (!document.body.classList.contains('ready')) return
  const rect = element => {
    const {left,top,width} = element.getBoundingClientRect()
    return {x:left,y:top+scrollY,width}
  }
  origin = rect(launch)
  destination = rect(dock)
  distance = document.querySelector('#work').offsetTop
  positionMachine()
}
const sizeObserver = new ResizeObserver(measureMachine)
for (const el of [launch,dock,document.querySelector('#work')]) sizeObserver.observe(el)
window.addEventListener('scroll',positionMachine,{passive:true})
reducedMotion.addEventListener('change',measureMachine)
window.addEventListener('splash:done',()=>{
  measureMachine()
  machine.render(<DeployPipeline/>)
  slogan.render(<BlurText text="Systems which don’t break" className="words" animateBy="words"
    trigger="css" direction="right" blur={6} distance={12} delay={90} stepDuration={.25}/>)
})
document.querySelector('#replay').addEventListener('click',()=>{
  origin=null
  locationStamp.style.opacity=''
  machine.render(null)
  slogan.render(null)
})
// Mount once. Toggling the parent class restarts the CSS timeline on replay.
window.showName = mode => roots.forEach((root,i)=>{
  if (mode === 'play') return
  const text = i ? 'ewale' : 'rathamesh'
  root.render(mode === 'instant' ? text :
    <BlurText text={text} animateBy="letters" trigger="css" direction="right"
      blur={7} distance={24} delay={i ? 230 : 145} stepDuration={0.42}/>)
})

// Bind once after the intro so replay never duplicates gesture listeners.
window.addEventListener('splash:done', () => {
  const globeEl = document.getElementById('footer-globe')
  if (globeEl) createRoot(globeEl).render(<DeskGlobe/>)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const enter = {duration: .2, ease: 'easeOut'}
  const exit = {duration: .15, ease: 'easeIn'}
  const progress = document.querySelector('.progress')
  scroll(animate(progress, {transform: ['scaleX(0)', 'scaleX(1)']}, {ease: 'linear'}))

  press('.bar a, button, .out', control => {
    if (reduced.matches) return
    animate(control, {transform: 'translate(2px, 2px)'}, {duration: .1, ease: 'easeOut'})
    return () => { animate(control, {transform: 'translate(0px, 0px)'}, exit) }
  })
  const kick = {type: 'spring', stiffness: 520, damping: 17}
  const nudge = control => {
    if (reduced.matches) return
    const item = control.querySelector(control.matches('.project-row') ? 'strong' : 'svg')
    const move = control.matches('.project-row') ? 'translateX(8px)'
      : control.matches('#replay') ? 'translateX(-4px)'
      : 'translate(3px, -3px)'
    animate(item, {transform: move}, kick)
    return () => { animate(item, {transform: 'translate(0px, 0px)'}, exit) }
  }
  const nudged = '.contact, #replay, .out, .project-row'
  hover(nudged, nudge)
  // Keyboard focus moves the same parts as the mouse.
  document.querySelectorAll(nudged).forEach(control => control.addEventListener('focus', () => {
    const end = control.matches(':focus-visible') && nudge(control)
    if (end) control.addEventListener('blur', end, {once: true})
  }))

  function reveal(element, delay = 0) {
    if (reduced.matches) return
    animate(element, {opacity: [0,1], transform: ['translateY(8px)','translateY(0px)']},
      {...enter, delay})
  }
  const projects = [...document.querySelectorAll('.project')]
  inView('.panel h2, .project, #about > p, .profiles, #about footer', element => {
    reveal(element, Math.max(0,projects.indexOf(element)) * .03)
  })
  // Every note is as tall as the tallest, except on touch screens, where all are open.
  const work = document.querySelector('#work')
  let noteWidth
  const levelNotes = () => {
    if (work.offsetWidth === noteWidth) return
    noteWidth = work.offsetWidth
    work.style.setProperty('--note', '0px')
    if (matchMedia('(hover: hover)').matches)
      work.style.setProperty('--note', Math.max(...[...work.querySelectorAll('.project .note')].map(note => note.offsetHeight)) + 'px')
  }
  new ResizeObserver(levelNotes).observe(work)
  // Pointing at a project opens its note, leaving closes it. Clicking follows the link.
  projects.forEach(project => {
    const note = project.querySelector('.note')
    const words = note.textContent.split(' ').map(text => {
      const word = document.createElement('span')
      word.textContent = text
      return word
    })
    note.replaceChildren(...words.flatMap(word => [word, ' ']))
    const open = () => {
      if (project.hasAttribute('data-active')) return
      projects.forEach(other => other.toggleAttribute('data-active', other === project))
      if (reduced.matches) return
      animate(words, {opacity: [0,1], transform: ['translateY(10px)','translateY(0px)']},
        {type: 'spring', stiffness: 420, damping: 26, delay: stagger(.012, {startDelay: .06})})
    }
    const close = () => project.toggleAttribute('data-active', project.querySelector(':focus-visible') !== null)
    hover(project, () => { open(); return close })
    project.addEventListener('focusin', event => { if (event.target.matches(':focus-visible')) open() })
    project.addEventListener('focusout', () => project.removeAttribute('data-active'))
  })
}, {once:true})
