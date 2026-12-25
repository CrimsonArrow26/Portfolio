import {useEffect,useRef,useState} from 'react'
import './endorsements.css'

// Words from visitors that the owner approved in the Sheet. They are only ever rendered as text.
type Quote={name:string,role:string,text:string}
const isQuote=(q:any):q is Quote=>!!q && [q.name,q.role,q.text].every(v=>typeof v==='string') && !!q.name && !!q.text

// Facts about the work, not their words. Anything they write comes through the Sheet like every other quote.
const clients=[
  {name:'Ronit Gadiya',company:'RenewEnergy Solutions',work:'Website for a solar installation company in Maharashtra.',href:'https://www.renewsolar.co.in/'},
  {name:'Chirag Gadiya',company:'Owner, CoZeo',work:'Online streetwear store.',href:'https://cozeo.vercel.app/'},
]

export default function Endorsements() {
  const [quotes,setQuotes]=useState<Quote[]|null>(null)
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
        if(!gone && Array.isArray(got.endorsements)) setQuotes(got.endorsements.filter(isQuote).slice(0,12))
      }).catch(()=>{})
    },{rootMargin:'600px 0px'})
    near.observe(place.current)
    return ()=>{gone=true;near.disconnect()}
  },[])

  return <section ref={place} className="en" aria-labelledby="en-clients">
    <h3 id="en-clients">Clients</h3>
    <ul className="en-clients">
      {clients.map(client=><li key={client.name}>
        <h4>{client.name}</h4>
        <strong>{client.company}</strong>
        <p>{client.work}</p>
        <a className="out" href={client.href} aria-label={'Visit site: '+client.company.replace('Owner, ','')}>Visit site <svg aria-hidden="true"><use href="#arrow"/></svg></a>
      </li>)}
    </ul>
    {!!quotes?.length && <><h3 id="en-title">Endorsements</h3><ul className="en-quotes">
      {quotes.map((quote,i)=><li key={i}>
        <figure>
          <blockquote><p>{quote.text}</p></blockquote>
          <figcaption><strong>{quote.name}</strong>{quote.role && <span>{quote.role}</span>}</figcaption>
        </figure>
      </li>)}
    </ul></>}
    {/* The contact form takes this link over; without it, it is an ordinary mail link. */}
    <div className="en-place">
      {quotes && <p className="en-ask">Worked with me? <a href={document.querySelector<HTMLAnchorElement>('a[href^="mailto:"]')?.href} data-endorse="">Write an endorsement</a></p>}
    </div>
  </section>
}
