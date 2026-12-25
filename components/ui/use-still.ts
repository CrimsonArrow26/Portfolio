import {useSyncExternalStore} from 'react'

const still=matchMedia('(prefers-reduced-motion: reduce)')
const watch=(run:()=>void)=>{
  still.addEventListener('change',run)
  return ()=>still.removeEventListener('change',run)
}

// True while motion is off, by the Motion button or by the device. It can change at any moment.
export const useStill=()=>useSyncExternalStore(watch,()=>still.matches)
