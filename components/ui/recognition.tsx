import {useEffect,useLayoutEffect,useState} from 'react'
import {createPortal} from 'react-dom'
import {animate,inView} from 'framer-motion'
import './recognition.css'

const at=(value:string,text:string)=><time dateTime={value}>{text}</time>

const HACKATHONS=[
  ['Kurukshetra 2025','Top 5 of 50 in our domain',<>Qualified for round 2. Cybersecurity and Blockchain, 24-hour national hackathon, MIT ACSC, Alandi, {at('2025-08','August 2025')}</>],
  ['GirlScript Summer of Code 2026','Contributor','Open Source track'],
  ['Stellar Build Station Pune','21-day builder sprint',<>Team Corvex, {at('2026-07','July 2026')}</>]
] as const

const ALSO=[
  ['Smart India Hackathon 2026','NMIET internal round, Team Omen'],
  ['Frontend Design Competition','NMIET, 2026'],
  ['Google Gemini QuizOff 2026','CampusCrew'],
  ['BackForge 2026','NMIET'],
  ['Samsung Solve for Tomorrow 2026',''],
  ['InnoHack 2.0','VIT Pune, 2025'],
  ['Neurathon 2025','PCCOE'],
  ['Ideathon 2025','Nutan Incubation Centre, NMIET'],
  ['ComSoc HackX 2025','Chandigarh University'],
  ['TENET Hack 25','AISSMS IOIT Pune'],
  ['Ctrl+Space','Newton School of Technology, ADYPU Pune'],
  ['Bharatiya Antariksh Hackathon 2025','ISRO, idea submitted'],
  ['Thrizll: Build to Bond','']
]

// Open pull requests. Change the title above the list when one is merged.
const PULLS=[
  ['Hoppscotch','Importing HAR files with HTTP/2 requests','https://github.com/hoppscotch/hoppscotch/pull/6960'],
  ['NPCI IndicBankBench','Reading and writing test files as UTF-8','https://github.com/npci/IndicBankBench/pull/9'],
  ['100 Days 100 Web Projects','Search bar, clear button and filters','https://github.com/dhairyagothi/100_days_100_web_project/pull/2873']
]

// One line each: name, who gave it, dates.
const CERTIFICATIONS=[
  ['Oracle Cloud Infrastructure 2025 Certified AI Foundations Associate','Oracle',<>Earned {at('2025-10','October 2025')}, valid until {at('2027-10','October 2027')}</>],
  ['Introduction to Generative AI Studio','Google Cloud course on Simplilearn SkillUp',<>Course completed {at('2025-11','November 2025')}</>]
] as const

const Seal=()=><svg className="rec-seal" viewBox="0 0 64 80" aria-hidden="true">
  <path className="rec-ribbon" d="M18 44 8 74l12-4 7 9 9-30zM46 44l10 30-12-4-7 9-9-30z"/>
  <path className="rec-rosette" d="m32 2 7 6 9-1 3 9 8 5-3 9 3 9-8 5-3 9-9-1-7 6-7-6-9 1-3-9-8-5 3-9-3-9 8-5 3-9 9 1z"/>
  <circle cx="32" cy="30" r="17"/>
  <path className="rec-tick" d="m23 30 6 6 12-13"/>
</svg>

export default function Recognition() {
  // Everything under the two columns sits after the section, so the cube trophy is sized
  // and centred by the first list alone and never ends up behind the rest.
  const [more,setMore]=useState<HTMLElement|null>(null)
  // Before the first paint, so the page never shows or measures an empty box.
  useLayoutEffect(()=>{
    const node=document.createElement('div')
    node.id='certifications'
    document.getElementById('recognition')?.after(node)
    setMore(node)
    return ()=>node.remove()
  },[])
  useEffect(()=>{
    if(!more) return
    return inView(more.querySelectorAll('h3,li'),element=>{
      if(matchMedia('(prefers-reduced-motion: reduce)').matches) return
      animate(element,{opacity:[0,1],transform:['translateY(16px)','translateY(0px)']},{type:'spring',stiffness:170,damping:24})
    })
  },[more])

  return <>
    <ul className="roles">
      <li>
        <h3>SUNHACKS 2K25</h3>
        <p><strong>Top 10 of 800+ teams</strong><span>International hackathon, Sandip University, Nashik, {at('2025-08','August 2025')}</span></p>
      </li>
      {HACKATHONS.map(([name,part,detail])=><li key={name}><h3>{name}</h3><p><strong>{part}</strong><span>{detail}</span></p></li>)}
    </ul>
    {more && createPortal(<>
      <h3 className="rec-also-title">Also took part in</h3>
      <ul className="rec-also">
        {ALSO.map(([name,detail])=><li key={name}><strong>{name}</strong>{detail}</li>)}
      </ul>
      <h3 className="rec-also-title rec-pulls-title">Open source fixes in review</h3>
      <ul className="rec-also">
        {PULLS.map(([name,fix,href])=><li key={name}><strong>{name}</strong><a href={href}>{fix}</a></li>)}
      </ul>
      <h3 className="rec-certs-title">Certifications</h3>
      <ul className="rec-certs">
        {CERTIFICATIONS.map(([name,by,when])=><li key={name}>
          <Seal/>
          <div><h4>{name}</h4><p><strong>{by}</strong></p><p>{when}</p></div>
        </li>)}
      </ul>
    </>,more)}
  </>
}
