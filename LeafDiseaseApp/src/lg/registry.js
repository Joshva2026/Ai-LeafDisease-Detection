import { useEffect,useState } from "react";
import api from "../api/api";
export function normalizeRegistry(data){
  if(!data?.success||!Array.isArray(data.classes)||typeof data.registry_version==="undefined")return null;
  const seen=new Set(),classes=[];
  for(const entry of data.classes){
    if(typeof entry?.id!=="string"||typeof entry.plant!=="string"||typeof entry.condition!=="string"||seen.has(entry.id))continue;
    seen.add(entry.id);classes.push({id:entry.id,plant:entry.plant,condition:entry.condition,healthy:entry.healthy===true});
  }
  return classes.length?{version:data.registry_version,count:classes.length,classes}:null;
}
let pending;
function fetchRegistry(){
  if(!pending)pending=api.get("/api/v1/classes",{timeout:8000}).then(({data})=>normalizeRegistry(data)).catch(()=>null).finally(()=>{pending=undefined;});
  return pending;
}
export function useRegistry(){
  const [registry,setRegistry]=useState(null);
  useEffect(()=>{let active=true;fetchRegistry().then(value=>{if(active)setRegistry(value)});return()=>{active=false};},[]);
  return registry;
}
