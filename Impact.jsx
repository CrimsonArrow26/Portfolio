import {createRoot} from 'react-dom/client'

// Coordinates are relative to the left edge of the two stacked letters.
function Impact() {
  return <>
  <svg className="ink-rays" viewBox="0 0 1000 600" preserveAspectRatio="none">
    {Array.from({length:39},(_,i)=>{
      const x=i<22?130+(i%11)*84:1000
      const y=i<11?0:i<22?600:(i-22)*37
      const w=[6,38,12,18,3][i%5]
      const depth=.26+(i*17%9)*.054
      return <path key={i} fill={i%6===1?'var(--signal)':'#101010'}
        d={`M${x} ${y} l${i<22?w:0} ${i<22?0:w} L${100+(x-100)*depth} ${300+(y-300)*depth}Z`}/>
    })}
  </svg>
  <svg className="impact-art" style={{top:'var(--land-y)'}} viewBox="0 0 100 100" fill="#0a0a0a">
    <defs>
      <pattern id="dots" width="4" height="4" patternUnits="userSpaceOnUse">
        <circle cx="1" cy="1" r=".96" fill="#101010"/>
      </pattern>
      <path id="puff" d="M0 0Q20-1 28-15C19-24 27-38 42-36C43-54 66-66 82-49C102-57 118-42 114-25C138-25 141 8 115 12C105 26 84 25 76 16Q60 26 49 12Z"/>
      <g id="cloud">
        <use href="#puff" transform="translate(3 5)" fill="var(--signal)"/>
        <use href="#puff" fill="#fffdf3" stroke="#101010" strokeWidth="2.4"/>
        <path d="M10 1Q46-3 57-15Q84 6 95-17Q100-4 127-13Q138 3 115 11Q98 30 76 15Q53 25 47 10Z" fill="url(#dots)"/>
        <path d="M39-25q9-9 17-4M70 5q11 12 20 1m12-24q8-6 16-4M79-47q7 5 7 12"
          fill="none" stroke="#101010" strokeWidth="1.8" strokeLinecap="round"/>
      </g>
      <g id="chip" stroke="#101010" strokeWidth="1.6">
        <path d="M0-10 15-2 0 6-15-2Z" fill="#fffdf3"/>
        <path d="M-15-2 0 6V21L-15 13Z" fill="var(--signal)"/>
        <path d="M15-2 0 6V21L15 13Z"/>
      </g>
    </defs>
    <g className="speed" fill="var(--signal)">
      <path d="M42-91 668-81 36-72ZM56-42 429-39 71-37ZM25 62 548 79 31 78Z"/>
      <path fill="#111" d="M5-20 510-32 44-15ZM33 3 820 12 23 14ZM6 51 665 56 34 58Z"/>
    </g>
    <g className="burst">
      <path d="M0-165 22-83 112-176 64-80 238-131 103-45 292-31 83 2 265 96 93 53 153 157 39 85 12 187-13 91-88 149-43 37-132 8-47-17-104-111-19-63Z" fill="var(--signal)"/>
      <path d="M-12-95 27-75 83-126 64-54 187-97 80-22 212-22 63 8 167 68 73 49 112 135 33 78 4 140-14 63-65 90-29 16-93-5-29-18-70-80-10-44Z" fill="#fffdf3" stroke="#111" strokeWidth="2"/>
      {Array.from({length:41},(_,i)=><path key={i} transform={'rotate('+i*8.78+')'}
        d={'M'+(116+i%5*9)+' 0L'+(187+i%7*22)+' -2l-7 '+(3+i%4)+'Z'} />)}
    </g>
    <g className="smoke">
      <use href="#cloud" transform="translate(2 -78) rotate(-32) scale(.91)"/>
      <use href="#cloud" transform="translate(24 2) rotate(-12) scale(1.14)"/>
      <use href="#cloud" transform="translate(-12 79) rotate(34) scale(1.2)"/>
      <use href="#cloud" transform="translate(-6 40) rotate(146) scale(.65)"/>
      <use href="#cloud" transform="translate(-2 -62) rotate(-115) scale(.68)"/>
      <use href="#chip" transform="translate(139 -127) rotate(25)"/>
      <use href="#chip" transform="translate(203 -48) rotate(-22) scale(.72)"/>
      <use href="#chip" transform="translate(157 106) rotate(38) scale(.85)"/>
      <use href="#chip" transform="translate(-37 129) rotate(-30) scale(.6)"/>
    </g>
  </svg></>
}
createRoot(document.querySelector('#impact')).render(<Impact/>)
