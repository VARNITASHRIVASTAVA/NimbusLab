// Pure domain logic: no HTTP, database connections or UI.
const { randomUUID } = require('node:crypto');
const C = require('./config');

class DomainError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}
const fail = (message, status) => { throw new DomainError(message, status); };
const admin = actor => { if (actor.role !== 'admin') fail('Administrator permission required.', 403); };
const owns = (actor, vm) => actor.role === 'admin' || actor.id === vm.tenant;
const capacity = () => Math.floor(C.PHYSICAL_CORES * C.CPU_OVERCOMMIT);

function newState() {
  return {
    revision: 0, policy: C.DEFAULT_POLICY,
    hosts: Array.from({length:C.HOST_COUNT}, (_,i)=>({id:'host-'+(i+1), name:'Host '+String(i+1).padStart(2,'0'), powered:true})),
    vms: [], events: [], history: []
  };
}

function hosts(s) {
  return s.hosts.map(h => {
    const running = s.vms.filter(v => v.host === h.id && v.status === 'Running');
    const usedCPU = running.reduce((a,v)=>a+v.cpu,0);
    const usedRAM = running.reduce((a,v)=>a+v.ram,0);
    return {...h, physicalCPU:C.PHYSICAL_CORES, totalCPU:capacity(), totalRAM:C.RAM_PER_HOST,
      usedCPU, usedRAM, freeCPU:capacity()-usedCPU, freeRAM:C.RAM_PER_HOST-usedRAM,
      running:running.length};
  });
}
const fits = (h,cpu,ram) => h.freeCPU >= cpu && h.freeRAM >= ram;
const score = (h,cpu,ram) => (h.freeCPU-cpu)/h.totalCPU + (h.freeRAM-ram)/h.totalRAM;
function selectHost(s,cpu,ram,exclude) {
  const candidates = hosts(s).filter(h=>h.id!==exclude && fits(h,cpu,ram));
  // Prefer already-active hosts; wake a sleeping host if required.
  const awake = candidates.filter(h=>h.powered);
  const available = awake.length ? awake : candidates;
  if(s.policy === 'Best-Fit') available.sort((a,b)=>score(a,cpu,ram)-score(b,cpu,ram)||a.id.localeCompare(b.id));
  return available[0];
}
function noHost(s,cpu,ram) {
  const all=hosts(s);
  if(!all.some(h=>h.freeCPU>=cpu)) fail('No host has '+cpu+' vCPU free.',409);
  if(!all.some(h=>h.freeRAM>=ram)) fail('No host has '+ram+' GB free RAM.',409);
  fail('No single host has both '+cpu+' free vCPU and '+ram+' GB free RAM.',409);
}
function record(s,actor,type,vm,details={},now=Date.now()) {
  if(s.events.length>=C.MAX_EVENTS) fail('Event limit reached. Ask the administrator to archive the demo database.',409);
  s.events.push({id:randomUUID(),type,vmId:vm?.id||null,vmName:vm?.name||null,tenant:vm?.tenant||null,actor:actor.id,at:now,...details});
}
function snapshot(s,now=Date.now()) {
  s.history.push({at:now,hosts:hosts(s).map(h=>({id:h.id,cpu:h.usedCPU/h.totalCPU,ram:h.usedRAM/h.totalRAM,powered:h.powered}))});
  s.history=s.history.slice(-C.HISTORY_LIMIT);
}
function wake(s,h) {s.hosts.find(x=>x.id===h.id).powered=true;}
function createVM(s,actor,input,now=Date.now()) {
  const name=typeof input.name==='string'?input.name.trim():'';
  const tenant=actor.role==='admin'?input.tenant:actor.id;
  if(!name||name.length>60) fail('VM name must contain 1–60 characters.');
  if(!['tenant1','tenant2'].includes(tenant)) fail('Choose a valid tenant.');
  const cpu=input.cpu,ram=input.ram;
  if(!Number.isInteger(cpu)||cpu<1||cpu>capacity()) fail('vCPU must be an integer from 1 to '+capacity()+'.');
  if(!Number.isInteger(ram)||ram<1||ram>C.RAM_PER_HOST) fail('RAM must be an integer from 1 to '+C.RAM_PER_HOST+' GB.');
  if(!C.OS_IMAGES.includes(input.image)) fail('Choose an OS image from the catalogue.');
  if(s.vms.length>=C.MAX_VMS) fail('VM history limit reached.',409);
  if(s.vms.some(v=>v.tenant===tenant&&v.name.toLowerCase()===name.toLowerCase()&&v.status!=='Terminated')) fail('A VM with this name already exists for this tenant.',409);
  const target=selectHost(s,cpu,ram);
  if(!target) noHost(s,cpu,ram);
  wake(s,target);
  const vm={id:randomUUID(),name,tenant,cpu,ram,image:input.image,host:target.id,status:'Running',createdAt:now};
  s.vms.push(vm);
  record(s,actor,'CREATE',vm,{to:target.id,policy:s.policy},now);
  snapshot(s,now);
  return vm;
}
function getVM(s,actor,id) {
  const vm=s.vms.find(v=>v.id===id&&owns(actor,v));
  if(!vm) fail('VM not found.',404);
  return vm;
}
function changeVM(s,actor,id,body,now=Date.now()) {
  const vm=getVM(s,actor,id), action=body.action;
  if(vm.status==='Terminated') fail('A terminated VM cannot be changed.',409);
  switch(action) {
    case 'stop':
      if(vm.status!=='Running') fail('Only running VMs can be stopped.',409);
      vm.status='Stopped'; record(s,actor,'STOP',vm,{},now); break;
    case 'start': {
      if(vm.status!=='Stopped') fail('Only stopped VMs can be started.',409);
      const old=vm.host;
      let target=hosts(s).find(h=>h.id===old&&fits(h,vm.cpu,vm.ram));
      if(!target) target=selectHost(s,vm.cpu,vm.ram);
      if(!target) noHost(s,vm.cpu,vm.ram);
      wake(s,target); vm.host=target.id; vm.status='Running';
      if(old!==vm.host) record(s,actor,'RELOCATE',vm,{from:old,to:vm.host},now);
      record(s,actor,'START',vm,{to:vm.host},now); break;
    }
    case 'terminate':
      record(s,actor,'TERMINATE',vm,{previousStatus:vm.status},now);
      vm.status='Terminated'; break;
    case 'migrate': {
      admin(actor);
      if(vm.status!=='Running') fail('Only running VMs may be live-migrated.',409);
      const target=hosts(s).find(h=>h.id===body.targetHost);
      if(!target||target.id===vm.host) fail('Choose a different destination host.');
      if(!fits(target,vm.cpu,vm.ram)) fail(target.name+' has '+target.freeCPU+' free vCPU and '+target.freeRAM+' GB free RAM; VM needs '+vm.cpu+' vCPU and '+vm.ram+' GB.',409);
      const old=vm.host; wake(s,target); vm.host=target.id;
      record(s,actor,'MIGRATE',vm,{from:old,to:vm.host},now); break;
    }
    default: fail('Unknown VM action.');
  }
  snapshot(s,now);
  return vm;
}
function setPolicy(s,actor,policy,now=Date.now()) {
  admin(actor);
  if(!['Best-Fit','First-Fit'].includes(policy)) fail('Invalid placement policy.');
  s.policy=policy; record(s,actor,'POLICY',null,{policy},now); snapshot(s,now);
  return {policy};
}
function bill(s,actor,tenant,now=Date.now()) {
  if(!['tenant1','tenant2'].includes(tenant)) fail('Tenant not found.',404);
  if(actor.role!=='admin'&&actor.id!==tenant) fail('You cannot view another tenant’s bill.',403);
  const events=new Map();
  for(const e of s.events) if(e.tenant===tenant&&e.vmId) {
    if(!events.has(e.vmId)) events.set(e.vmId,[]);
    events.get(e.vmId).push(e);
  }
  const round=n=>Math.round(n*100)/100;
  const lines=s.vms.filter(v=>v.tenant===tenant).map(v=>{
    let start=null,ms=0,periods=[];
    for(const e of events.get(v.id)||[]) {
      if(e.type==='CREATE'||e.type==='START') start=e.at;
      if((e.type==='STOP'||e.type==='TERMINATE')&&start!==null) {
        const duration=Math.max(0,e.at-start); ms+=duration;
        periods.push({start,end:e.at,hours:duration/3600000}); start=null;
      }
    }
    if(start!==null) {
      const duration=Math.max(0,now-start); ms+=duration;
      periods.push({start,end:null,hours:duration/3600000});
    }
    const hours=ms/3600000,cpuCost=hours*v.cpu*C.CPU_RATE,ramCost=hours*v.ram*C.RAM_RATE;
    return {id:v.id,name:v.name,status:v.status,cpu:v.cpu,ram:v.ram,hours,periods,cpuCost:round(cpuCost),ramCost:round(ramCost),total:round(cpuCost+ramCost)};
  });
  return {tenant,asOf:now,lines,total:round(lines.reduce((a,v)=>a+v.total,0))};
}
function consolidate(s,actor,now=Date.now()) {
  admin(actor);
  const before=hosts(s).filter(h=>h.powered).length;
  // Evacuate a low-utilization host only if ALL its VMs fit elsewhere.
  // Evaluate on a copy so an unsuccessful attempt leaves no changes.
  const order=hosts(s).filter(h=>h.powered).sort((a,b)=>a.usedCPU/a.totalCPU+a.usedRAM/a.totalRAM-b.usedCPU/b.totalCPU-b.usedRAM/b.totalRAM);
  let moved=0;
  for(const source of order) {
    const active=hosts(s).filter(h=>h.powered);
    if(active.length<=1||!active.some(h=>h.id===source.id)) continue;
    const remaining=active.filter(h=>h.id!==source.id).map(h=>({...h}));
    const vms=s.vms.filter(v=>v.host===source.id&&v.status==='Running')
      .sort((a,b)=>b.cpu/capacity()+b.ram/C.RAM_PER_HOST-a.cpu/capacity()-a.ram/C.RAM_PER_HOST);
    const plan=[];
    for(const vm of vms) {
      const target=remaining.filter(h=>fits(h,vm.cpu,vm.ram)).sort((a,b)=>score(a,vm.cpu,vm.ram)-score(b,vm.cpu,vm.ram))[0];
      if(!target) break;
      target.freeCPU-=vm.cpu; target.freeRAM-=vm.ram;
      plan.push({vm,target});
    }
    if(plan.length!==vms.length) continue;
    for(const {vm,target} of plan) {
      const from=vm.host; vm.host=target.id;
      record(s,actor,'MIGRATE',vm,{from,to:vm.host,reason:'consolidation'},now); moved++;
    }
    s.hosts.find(h=>h.id===source.id).powered=false;
    record(s,actor,'POWER_OFF',null,{host:source.id},now);
  }
  snapshot(s,now);
  const after=hosts(s).filter(h=>h.powered).length;
  return {before,after,moved,wattsSaved:(before-after)*C.HOST_WATTS,dailyKWh:(before-after)*C.HOST_WATTS*24/1000};
}

module.exports={DomainError,newState,hosts,selectHost,createVM,changeVM,setPolicy,bill,consolidate,snapshot,owns,admin};
