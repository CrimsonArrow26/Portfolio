import {useEffect,useRef,useState} from 'react'
import './endorsements.css'

type Quote={name:string,role:string,text:string,href?:string}

// Words a client sent to the owner, exactly as they wrote them. Never write or improve one here.
// One line each: {name:'',role:'',text:'',href:''}, where href is their site and can be left out.
const QUOTES:Quote[]=[]

// Words from visitors that the owner approved in the Sheet. They are only ever rendered as text.
const isQuote=(q:any):q is Quote=>!!q && [q.name,q.role,q.text].every(v=>typeof v==='string') && !!q.name && !!q.text

// The page adds its own quotation marks, so a pair typed around the words is dropped.
const tidy=({name,role,text,href}:Quote)=>({name,role,href,text:text.trim().replace(/^["“]([^"“”]*)["”]$/,'$1')})
const same=(a:Quote,b:Quote)=>[a.name,a.text].join('\n').toLowerCase().replace(/\s+/g,' ')===[b.name,b.text].join('\n').toLowerCase().replace(/\s+/g,' ')
const initials=(name:string)=>{
  const words=name.trim().split(/\s+/)
  return [words[0],...words.slice(1).slice(-1)].map(word=>Array.from(word)[0]).join('').toUpperCase()
}
const two=(n:number)=>String(n).padStart(2,'0')

// Facts about the work, not their words. They show while there are no quotes.
const clients=[
  {name:'Ronit Gadiya',company:'RenewEnergy Solutions',work:'Website for a solar installation company in Maharashtra.',href:'https://www.renewsolar.co.in/'},
  {name:'Chirag Gadiya',company:'Owner, CoZeo',work:'Online streetwear store.',href:'https://cozeo.vercel.app/'},
]

function Clients() {
  return <>
    <h3 id="en-title">Clients</h3>
    <ul className="en-clients">
      {clients.map(client=><li key={client.name}>
        <h4>{client.name}</h4>
        <strong>{client.company}</strong>
        <p>{client.work}</p>
        <a className="out" href={client.href} aria-label={'Visit site: '+client.company.replace('Owner, ','')}>Visit site <svg aria-hidden="true"><use href="#arrow"/></svg></a>
      </li>)}
    </ul>
  </>
}

// Every quote lies in the same cell, so the panel is always as high as the tallest one
// and changing quotes never moves the page.
function Slider({quotes}:{quotes:Quote[]}) {
  const [at,setAt]=useState(0)
  const [moved,setMoved]=useState(false)
  const touch=useRef<{x:number,y:number}|null>(null)
  const many=quotes.length>1
  const go=(step:number)=>{
    if(!many) return
    setMoved(true)
    setAt(i=>(i+step+quotes.length)%quotes.length)
  }
  return <>
    <h3 id="en-title">Endorsements</h3>
    <div className="en-slider" role="group" aria-labelledby="en-title"
      onKeyDown={e=>{
        const step={ArrowLeft:-1,ArrowRight:1}[e.key]
        if(!step || !many || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
        e.preventDefault()
        go(step)
      }}
      onTouchStart={e=>{touch.current=e.touches.length===1 ? {x:e.touches[0].clientX,y:e.touches[0].clientY} : null}}
      onTouchEnd={e=>{
        const from=touch.current, to=e.changedTouches[0]
        touch.current=null
        if(!from) return
        const x=to.clientX-from.x
        if(Math.abs(x)>50 && Math.abs(x)>2*Math.abs(to.clientY-from.y)) go(x<0 ? 1 : -1)
      }}>
      <div className="en-slides" aria-live={moved ? 'polite' : 'off'}>
        {quotes.map((quote,i)=><figure key={i} data-on={i===at || undefined}
          data-size={quote.text.length>420 ? 'long' : quote.text.length>160 ? 'medium' : undefined}
          {...many && {role:'group','aria-label':`${i+1} of ${quotes.length}`}}>
          <blockquote><p>“{quote.text}”</p></blockquote>
          <figcaption>
            <b aria-hidden="true">{initials(quote.name)}</b>
            <div>
              <strong>{quote.name}</strong>
              {quote.role && <span>{quote.role}</span>}
              {quote.href && <a className="out" href={quote.href} aria-label={'Visit site: '+quote.name}>Visit site <svg aria-hidden="true"><use href="#arrow"/></svg></a>}
            </div>
          </figcaption>
        </figure>)}
      </div>
      {many && <>
        <div className="en-steps">
          <span aria-hidden="true">{two(at+1)} / {two(quotes.length)}</span>
          <button type="button" aria-label="Previous endorsement" onClick={()=>go(-1)}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M15 8H2M8 2 2 8l6 6"/></svg></button>
          <button type="button" aria-label="Next endorsement" onClick={()=>go(1)}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M1 8h13M8 2l6 6-6 6"/></svg></button>
        </div>
        <div className="en-line" aria-hidden="true"><i style={{transform:`scaleX(${(at+1)/quotes.length})`}}/></div>
      </>}
    </div>
  </>
}

export default function Endorsements() {
  const [sent,setSent]=useState<Quote[]|null>(null)
  const place=useRef<HTMLElement>(null)

  useEffect(()=>{
    const sheet=document.querySelector<HTMLElement>('.board')?.dataset.scores
    if(!sheet || !place.current) return
    let gone=false
    const near=new IntersectionObserver(entries=>{
      if(!entries.some(entry=>entry.isIntersecting)) return
      near.disconnect()
      fetch(sheet+'?endorsements=1').then(r=>r.json()).then(got=>{
        // An older script has no endorsements, so there is nothing to invite people to.
        // A link only ever comes from the list above, never from the Sheet.
        if(!gone && Array.isArray(got.endorsements)) setSent(got.endorsements.filter(isQuote).slice(0,12).map(({name,role,text}:Quote)=>({name,role,text})))
      }).catch(()=>{})
    },{rootMargin:'600px 0px'})
    near.observe(place.current)
    return ()=>{gone=true;near.disconnect()}
  },[])

  const quotes=[...QUOTES,...sent ?? []].map(tidy).filter((quote,i,all)=>all.findIndex(other=>same(other,quote))===i)
  return <section ref={place} className="en" aria-labelledby="en-title">
    {quotes.length>0 ? <Slider quotes={quotes}/> : <Clients/>}
    {/* The contact form takes this link over; without it, it is an ordinary mail link. */}
    <div className="en-place">
      {sent && <p className="en-ask">Worked with me? <a href={document.querySelector<HTMLAnchorElement>('a[href^="mailto:"]')?.href} data-endorse="">Write an endorsement</a></p>}
    </div>
  </section>
}
