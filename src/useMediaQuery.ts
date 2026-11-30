import { useEffect, useState } from 'preact/hooks';

/** Live result of a CSS media query (false where matchMedia is missing). */
export function useMediaQuery(query:string):boolean{
 const get=()=>typeof matchMedia!=='undefined'&&matchMedia(query).matches;
 const [matches,setMatches]=useState(get);
 useEffect(()=>{
  if(typeof matchMedia==='undefined')return;
  const list=matchMedia(query),change=()=>setMatches(list.matches);
  change();
  if(list.addEventListener){list.addEventListener('change',change);return()=>list.removeEventListener('change',change);}
  list.addListener(change);return()=>list.removeListener(change);
 },[query]);
 return matches;
}
