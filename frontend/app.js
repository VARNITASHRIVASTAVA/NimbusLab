'use strict';
const app=document.getElementById('app'),dialog=document.getElementById('dialog'),toast=document.getElementById('toast');
const API=window.NIMBUS_API.replace(/\/$/,'');
let token=sessionStorage.getItem('nimbusToken')||'',state=null,page='overview',filter='',statusFilter='All',toastTimer,busy=false,billTenant='';
const h=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=value=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',minimumFractionDigits:2,maximumFractionDigits:2}).format(value);
const date=value=>new Date(value).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short'});
const duration=hours=>hours<1?(hours*60).toFixed(1)+' min':hours.toFixed(2)+' h';
const icon=(name)=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+({
  overview:'<rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="3" width="8" height="8" rx="1"/><rect x="3" y="13" width="8" height="8" rx="1"/><rect x="13" y="13" width="8" height="8" rx="1"/>',
  server:'<rect x="3" y="3" width="18" height="8" rx="2"/><rect x="3" y="13" width="18" height="8" rx="2"/><path d="M6 7h.01M6 17h.01M10 7h7M10 17h7"/>',
  vm:'<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M12 17v4m-4 0h8"/>',
  billing:'<path d="M5 3h14v18l-3-2-4 2-4-2-3 2zM9 8h6M9 12h6M9 16h3"/>',
  history:'<path d="M3 12a9 9 0 1 1 3 6.7M3 5v7h7M12 7v5l3 2"/>',
  heat:'<path d="M3 20V4m0 16h18M7 16v-3m4 3V8m4 8v-5m4 5V5"/>',
  cpu:'<rect x="6" y="6" width="12" height="12" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 2v4m6-4v4M9 18v4m6-4v4M2 9h4m-4 6h4m12-6h4m-4 6h4"/>',
  ram:'<rect x="3" y="7" width="18" height="10" rx="2"/><path d="M7 10v4m5-4v4m5-4v4M6 17v3m4-3v3m4-3v3m4-3v3"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',refresh:'<path d="M20 10a8 8 0 1 0-2 8m2-14v6h-6"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>',
  settings:'<path d="M4 7h16M4 12h16M4 17h16"/><circle cx="8" cy="7" r="2" fill="white"/><circle cx="16" cy="12" r="2" fill="white"/><circle cx="10" cy="17" r="2" fill="white"/>'
}[name]||'<circle cx="12" cy="12" r="8"/>')+'</svg>';
const pill=(s)=>'<span class="pill '+h(s.toLowerCase())+'">'+h(s)+'</span>';
const metric=(label,value,sub,ico)=>'<div class="panel metric"><div class="metric-label"><span class="metric-icon">'+icon(ico)+'</span>'+h(label)+'</div><strong>'+h(value)+'</strong><small>'+h(sub)+'</small></div>';
const btn=(label,action,cls='secondary',extra='')=>'<button class="'+cls+'" data-action="'+action+'" '+extra+'>'+label+'</button>';
const title=(t,sub,actions='')=>'<header class="page-head"><div><h1>'+h(t)+'</h1><p>'+h(sub)+'</p></div><div class="actions">'+actions+'</div></header>';
const empty=(heading,desc)=>'<div class="empty">'+icon('vm')+'<strong>'+h(heading)+'</strong>'+h(desc)+'</div>';
const isAdmin=()=>state?.user.role==='admin';
function notify(message,bad=false){toast.textContent=message;toast.className='show'+(bad?' bad':'');clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.className='',5000);}
async function request(url,method='GET',body){
  const headers={};if(token)headers.Authorization='Bearer '+token;if(body!==undefined)headers['Content-Type']='application/json';
  let r;try{r=await fetch(API+url,{method,headers,body:body===undefined?undefined:JSON.stringify(body)});}catch{throw new Error('Cannot reach the backend. Check that the server is running and the API URL is correct.');}
  const raw=await r.text();let data;try{data=JSON.parse(raw);}catch{throw new Error('Backend did not return JSON. Verify the API URL.');}
  if(!r.ok){if(r.status===401&&url!=='/api/auth/login'){logout();throw new Error('Session expired. Please sign in again.');}throw new Error(data.error||'Request failed.');}
  return data;
}
async function refresh(renderNow=true){state=await request('/api/dashboard');if(renderNow)render();}
function logout(){token='';sessionStorage.removeItem('nimbusToken');state=null;page='overview';filter='';statusFilter='All';billTenant='';if(dialog.open)dialog.close();renderLogin();}
function renderLogin(){
  app.innerHTML='<div class="login-page"><section class="login-hero"><div class="brand"><span class="brand-mark">N</span>NimbusLab</div><div><div class="overline">ABES • Cloud Computing Lab</div><h1>Manage your virtual infrastructure.</h1><p>Provision virtual machines, monitor a resource pool and track tenant costs in a simulated cloud environment.</p><div class="hero-rack" aria-hidden="true">'+Array.from({length:4},()=>'<div><span></span><span></span><span></span><span></span></div>').join('')+'</div></div><p class="help">Educational simulation · No real cloud VMs or charges</p></section><section class="login-main"><form class="login-form" id="login"><h2>Sign in to NimbusLab</h2><p class="subtle">Choose your account to access the cloud console.</p><div class="form-group"><label for="username">Account</label><select id="username" name="username"><option value="admin">Administrator</option><option value="tenant1">Tenant 1 · CSE Lab</option><option value="tenant2">Tenant 2 · AI & ML Lab</option></select></div><div class="form-group"><label for="password">Password</label><input type="password" id="password" name="password" required autocomplete="current-password"></div><div class="error-text" id="login-error" role="alert"></div><button class="primary wide" type="submit">Sign in</button><div class="banner">'+icon('info')+'<span>Local setup: find your account passwords in the generated <b>.env</b> file. For the online demo, use the credentials supplied by the project owner.</span></div></form></section></div>';
}
function hostCard(host){
  const bar=(label,used,total,ram)=>'<div class="bar-label"><span>'+label+'</span><b>'+used+' / '+total+'</b></div><div class="track"><div class="fill '+(used/total>.8?'warn':ram?'ram':'')+'" style="width:'+used/total*100+'%"></div></div>';
  return '<div class="host"><div class="host-title">'+icon('server')+'<strong>'+h(host.name)+'</strong>'+pill(host.powered?'Online':'Offline')+'</div><p class="host-desc">'+host.physicalCPU+' physical cores · '+host.totalCPU+' vCPU · '+host.totalRAM+' GB RAM</p>'+bar('Virtual CPU',host.usedCPU,host.totalCPU,false)+bar('Memory (GB)',host.usedRAM,host.totalRAM,true)+'<div class="host-footer"><span>'+host.freeCPU+' vCPU / '+host.freeRAM+' GB free</span><span>'+host.running+' running</span></div></div>';
}
const tenantName=id=>state.tenants.find(t=>t.id===id)?.name||id;
function eventLabel(e){
  const details=e.from&&e.to?' · '+e.from+' → '+e.to:e.to?' · '+e.to:e.policy?' · '+e.policy:e.host?' · '+e.host:'';
  return e.type+(e.vmName?' · '+e.vmName:'')+details;
}
function eventsList(events){return events.length?'<div class="events">'+events.map(e=>'<div class="event"><span class="event-icon">'+icon('history')+'</span><div><strong>'+h(eventLabel(e))+'</strong><small>'+h(date(e.at))+' · '+h(e.tenant?tenantName(e.tenant):e.actor)+'</small></div></div>').join('')+'</div>':empty('No activity yet','Create a virtual machine to populate the event log.');}
const vmActions=v=>v.status==='Terminated'?'<span class="subtle">Final state</span>':'<div class="actions">'+(v.status==='Running'?btn('Stop','vm-action','small-button','data-id="'+h(v.id)+'" data-op="stop"')+(isAdmin()?btn('Migrate','migrate','small-button','data-id="'+h(v.id)+'"'):''):btn('Start','vm-action','small-button','data-id="'+h(v.id)+'" data-op="start"'))+btn('Terminate','terminate','small-button','data-id="'+h(v.id)+'"')+'</div>';
function vmTable(vms,actions=true){
  if(!vms.length)return empty('No virtual machines','Create a VM to start provisioning resources.');
  return '<div class="table-wrap"><table><thead><tr><th>Name / OS image</th>'+(isAdmin()?'<th>Tenant</th>':'')+'<th>Size</th><th>Host</th><th>Status</th>'+(actions?'<th>Actions</th>':'')+'</tr></thead><tbody>'+vms.map(v=>'<tr><td class="name">'+h(v.name)+'<br><small class="subtle">'+h(v.image)+'</small></td>'+(isAdmin()?'<td>'+h(tenantName(v.tenant))+'</td>':'')+'<td>'+v.cpu+' vCPU · '+v.ram+' GB</td><td>'+h(v.host)+'</td><td>'+pill(v.status)+'</td>'+(actions?'<td>'+vmActions(v)+'</td>':'')+'</tr>').join('')+'</tbody></table></div>';
}
function overview(){
  const v=state.vms,active=v.filter(x=>x.status==='Running');
  const sum=(a,p)=>a.reduce((s,x)=>s+x[p],0);
  const metrics=isAdmin()?
    metric('Physical hosts',state.hosts.filter(x=>x.powered).length+' / '+state.hosts.length,'Powered on','server')+
    metric('Running VMs',active.length,v.length+' total VM records','vm')+
    metric('vCPU allocated',sum(state.hosts,'usedCPU')+' / '+sum(state.hosts,'totalCPU'),'Includes '+state.config.CPU_OVERCOMMIT+'× CPU overcommit','cpu')+
    metric('RAM allocated',sum(state.hosts,'usedRAM')+' / '+sum(state.hosts,'totalRAM')+' GB','No memory overcommit','ram'):
    metric('Running VMs',active.length,v.length+' total VM records','vm')+
    metric('Allocated vCPU',sum(active,'cpu'),'Running VMs only','cpu')+
    metric('Allocated RAM',sum(active,'ram')+' GB','Running VMs only','ram')+
    metric('Current bill',money(state.bills[0]?.total||0),'Simulated measured usage','billing');
  return title(isAdmin()?'Infrastructure overview':'My cloud workspace',isAdmin()?'Resource pool and virtual machine activity.':'Manage your own virtual machines and usage.',btn(icon('refresh'),'refresh')+btn('+ Create VM','create','primary'))+
    '<div class="metrics">'+metrics+'</div>'+ (isAdmin()?'<div class="layout"><section class="panel"><div class="panel-head"><div><h2>Physical host pool</h2><p>Live capacity and resource allocation</p></div><span class="pill online">'+state.hosts.filter(x=>x.powered).length+' active</span></div><div class="host-grid">'+state.hosts.map(hostCard).join('')+'</div><div class="settings-control"><strong>Placement policy</strong><select id="policy" aria-label="Placement policy"><option '+(state.policy==='Best-Fit'?'selected':'')+'>Best-Fit</option><option '+(state.policy==='First-Fit'?'selected':'')+'>First-Fit</option></select></div></section><section class="panel"><div class="panel-head"><h2>Recent activity</h2>'+btn('View log','navigate','small-button','data-page="events"')+'</div>'+eventsList(state.events.slice(0,6))+'</section></div>':'')+
    '<section class="panel section"><div class="panel-head"><h2>'+ (isAdmin()?'Virtual machines':'My virtual machines')+'</h2>'+btn('View all','navigate','small-button','data-page="vms"')+'</div>'+vmTable(v.slice().reverse().slice(0,6),false)+'</section>'+
    (!isAdmin()?'<section class="panel"><div class="panel-head"><h2>Recent activity</h2></div>'+eventsList(state.events.slice(0,6))+'</section>':'');
}
function filteredVMs(){return state.vms.filter(v=>(statusFilter==='All'||v.status===statusFilter)&&[v.name,v.image,v.host,tenantName(v.tenant)].some(x=>x.toLowerCase().includes(filter.toLowerCase()))).slice().reverse();}
function virtualMachines(){return title('Virtual machines','Provision and manage simulated instances.',btn(icon('refresh'),'refresh')+btn('+ Create VM','create','primary'))+'<section class="panel"><div class="filters"><input id="vm-filter" type="search" placeholder="Search virtual machines" value="'+h(filter)+'" aria-label="Search VMs"><select id="status-filter" aria-label="Filter status">'+['All','Running','Stopped','Terminated'].map(s=>'<option '+(statusFilter===s?'selected':'')+'>'+s+'</option>').join('')+'</select></div><div id="vm-table">'+vmTable(filteredVMs())+'</div></section>';}
function billing(){
  if(!billTenant||!state.bills.some(b=>b.tenant===billTenant))billTenant=state.bills[0]?.tenant;
  const b=state.bills.find(x=>x.tenant===billTenant)||{lines:[],total:0};
  const c=state.config;
  return title('Usage & billing','Charges are simulated and derived from running periods.',btn(icon('refresh')+' Refresh','refresh'))+
    '<div class="metrics">'+metric('Total bill',money(b.total),'As of '+date(state.asOf),'billing')+metric('CPU charges',money(b.lines.reduce((a,v)=>a+v.cpuCost,0)),'₹'+c.CPU_RATE+' per vCPU-hour','cpu')+metric('Memory charges',money(b.lines.reduce((a,v)=>a+v.ramCost,0)),'₹'+c.RAM_RATE+' per GB-hour','ram')+metric('Metered VMs',b.lines.length,'Includes terminated VMs','vm')+'</div>'+
    '<section class="panel section"><div class="panel-head"><div><h2>Tenant breakdown</h2><p>Running time only; migration does not restart billing.</p></div>'+(isAdmin()?'<select id="bill-tenant" aria-label="Tenant">'+state.tenants.map(t=>'<option value="'+h(t.id)+'" '+(t.id===billTenant?'selected':'')+'>'+h(t.name)+'</option>').join('')+'</select>':'')+'</div>'+
    (b.lines.length?'<div class="table-wrap"><table><thead><tr><th>VM</th><th>Status</th><th>Running time</th><th>CPU</th><th>RAM</th><th>Total</th></tr></thead><tbody>'+b.lines.map(v=>'<tr><td class="name">'+h(v.name)+'</td><td>'+pill(v.status)+'</td><td>'+duration(v.hours)+'</td><td>'+money(v.cpuCost)+'</td><td>'+money(v.ramCost)+'</td><td><b>'+money(v.total)+'</b></td></tr>').join('')+'</tbody></table></div>':empty('No billable usage','Run a virtual machine to generate measured usage.'))+'</section>'+
    '<section class="panel padded"><h2>Running periods</h2><p class="help">Each period begins with CREATE or START and ends with STOP or TERMINATE. An open period ends at the current calculation time.</p>'+b.lines.map(v=>'<details class="bill-detail"><summary>'+h(v.name)+' · '+v.periods.length+' period(s)</summary><ul>'+v.periods.map(p=>'<li>'+h(date(p.start))+' → '+(p.end?h(date(p.end)):'Still running')+' ('+duration(p.hours)+')</li>').join('')+'</ul></details>').join('')+'</section>';
}
function heatmap(){
  const history=state.history.slice(-20),n=Math.max(history.length,1);
  const palette=(x)=>'hsl(214 82% '+(96-Math.min(1,x)*57)+'%)';
  let rows='';
  for(const host of state.hosts)for(const resource of ['cpu','ram']){
    rows+='<span class="heat-label">'+h(host.name)+' '+resource.toUpperCase()+'</span>'+history.map(s=>{
      const p=s.hosts.find(x=>x.id===host.id),value=p?.[resource]||0;
      return '<div class="heat-cell" style="background:'+(p?.powered===false?'#bac5d5':palette(value))+'" title="'+h(date(s.at)+' · '+host.name+' '+resource+' '+Math.round(value*100)+'%'+(p?.powered===false?' (off)':''))+'"></div>';
    }).join('');
  }
  const active=state.hosts.filter(x=>x.powered).length,off=state.hosts.length-active,w=off*state.config.HOST_WATTS;
  return title('Efficiency & analytics','Resource history and simulated host consolidation.',btn(icon('refresh')+' Refresh','refresh')+btn('Consolidate hosts','consolidate','primary'))+
    '<div class="metrics">'+metric('Powered-on hosts',active,'Out of '+state.hosts.length,'server')+metric('Powered-off hosts',off,'Empty hosts after consolidation','server')+metric('Estimated savings',w+' W','Versus all hosts powered on','heat')+metric('Daily energy saved',(w*24/1000).toFixed(2)+' kWh','Assuming constant '+state.config.HOST_WATTS+' W per host','heat')+'</div>'+
    '<section class="panel section"><div class="panel-head"><div><h2>Host utilization heatmap</h2><p>Latest '+history.length+' snapshots, oldest to newest. Hover a cell to inspect its value and timestamp.</p></div></div><div class="heatmap-wrap"><div class="heatmap" style="grid-template-columns:115px repeat('+n+',minmax(16px,1fr))">'+rows+'</div><div class="legend"><span>0%</span>'+[0,.25,.5,.75,1].map(x=>'<i style="background:'+palette(x)+'"></i>').join('')+'<span>100%</span><i style="background:#bac5d5"></i><span>Powered off</span></div><p class="help">Snapshots are recorded after VM changes and policy updates. They represent allocated capacity, not measured CPU load.</p></div></section>'+
    '<section class="panel padded"><h2>Consolidation strategy</h2><p class="help">A low-utilization host is evacuated only when all its running VMs can fit on other powered-on hosts. Empty hosts are marked off, retaining at least one online host. New allocations can wake a host when necessary. Energy savings are estimated, not measured.</p></section>';
}
function eventPage(){return title('Event log','Audit trail for VM and infrastructure operations.',btn(icon('refresh')+' Refresh','refresh'))+'<section class="panel"><div class="panel-head"><h2>Latest '+state.events.length+' events</h2></div>'+eventsList(state.events)+'</section>';}
function render(){
  if(!state)return renderLogin();
  const nav=[['overview','Overview','overview'],['vms','Virtual machines','vm'],['billing','Usage & billing','billing'],['events','Event log','history'],...(isAdmin()?[['analytics','Efficiency','heat']]:[])];
  if(!nav.some(x=>x[0]===page))page='overview';
  app.innerHTML='<div class="shell"><aside class="sidebar"><div class="brand"><span class="brand-mark">N</span>NimbusLab</div><div><div class="nav-label">Cloud workspace</div><nav class="nav">'+nav.map(([key,label,ico])=>'<button data-action="navigate" data-page="'+key+'" class="'+(page===key?'active':'')+'">'+icon(ico)+h(label)+'</button>').join('')+'</nav></div><div class="sidebar-footer"><small>Educational IaaS simulator</small><button class="signout" data-action="logout">Sign out</button></div></aside><div class="workspace"><header class="topbar"><div><span class="crumb">Console</span><span class="subtle">/</span><strong>'+h(nav.find(x=>x[0]===page)[1])+'</strong></div><div><span class="avatar">'+h(state.user.name[0])+'</span><span class="account-text">'+h(state.user.name)+'</span>'+btn('Sign out','logout','small-button')+'</div></header><div class="workspace-inner">'+(state.mode==='local'?'<div class="banner">'+icon('info')+'<span><b>Local practice mode.</b> Data is stored on this computer. Configure MongoDB before your final cloud deployment.</span></div>':'')+({overview,vms:virtualMachines,billing,events:eventPage,analytics:heatmap}[page]())+'</div></div></div>';
}
function openDialog(html){dialog.innerHTML='<div class="dialog-content">'+html+'</div>';dialog.showModal();}
function createDialog(){
  const c=state.config,cap=Math.floor(c.PHYSICAL_CORES*c.CPU_OVERCOMMIT);
  openDialog('<h2 class="dialog-title">Create virtual machine</h2><p class="help">NimbusLab finds a host with enough vCPU and RAM.</p><form id="create-form"><div class="form-group"><label for="vm-name">VM name</label><input id="vm-name" name="name" placeholder="e.g. Python Lab" required maxlength="60"></div>'+(isAdmin()?'<div class="form-group"><label for="tenant">Tenant</label><select id="tenant" name="tenant">'+state.tenants.map(t=>'<option value="'+h(t.id)+'">'+h(t.name)+'</option>').join('')+'</select></div>':'')+'<div class="two-col"><div class="form-group"><label for="cpu">vCPU</label><input type="number" name="cpu" id="cpu" min="1" max="'+cap+'" value="4" step="1" required></div><div class="form-group"><label for="ram">RAM (GB)</label><input type="number" name="ram" id="ram" min="1" max="'+c.RAM_PER_HOST+'" value="8" step="1" required></div></div><div class="form-group"><label for="image">OS image</label><select id="image" name="image">'+c.OS_IMAGES.map(x=>'<option>'+h(x)+'</option>').join('')+'</select></div><div class="rate-box">Estimated hourly rate<strong id="rate">'+money(4*c.CPU_RATE+8*c.RAM_RATE)+'/h</strong></div><div class="error-text" id="dialog-error" role="alert"></div><div class="dialog-actions">'+btn('Cancel','close','secondary','type="button"')+'<button type="submit" class="primary">Create VM</button></div></form>');
}
function migrateDialog(v){
  const options=state.hosts.filter(x=>x.id!==v.host).map(x=>'<option value="'+h(x.id)+'">'+h(x.name)+' · '+x.freeCPU+' vCPU / '+x.freeRAM+' GB free'+(x.freeCPU<v.cpu||x.freeRAM<v.ram?' (insufficient capacity)':'')+'</option>');
  openDialog('<h2 class="dialog-title">Live migrate '+h(v.name)+'</h2><p class="help">From '+h(v.host)+' · '+v.cpu+' vCPU · '+v.ram+' GB RAM. The existing running period is preserved.</p><form id="migrate-form" data-id="'+h(v.id)+'"><div class="form-group"><label for="targetHost">Destination</label><select id="targetHost" name="targetHost" required>'+options.join('')+'</select></div><div class="error-text" id="dialog-error" role="alert"></div><div class="dialog-actions">'+btn('Cancel','close','secondary','type="button"')+'<button type="submit" class="primary">Migrate VM</button></div></form>');
}
function confirmDialog(label,desc,action,id){
  openDialog('<h2 class="dialog-title">'+h(label)+'</h2><p class="help">'+h(desc)+'</p><div class="error-text" id="dialog-error" role="alert"></div><div class="dialog-actions">'+btn('Cancel','close')+btn(h(label),action,action==='confirm-terminate'?'danger':'primary',id?'data-id="'+h(id)+'"':'')+'</div>');
}
async function mutate(url,method,body,success){
  if(busy)return;busy=true;
  const buttons=[...document.querySelectorAll('button')];buttons.forEach(b=>b.disabled=true);
  const error=document.getElementById('dialog-error');if(error)error.textContent='';
  try{const result=await request(url,method,body);if(dialog.open)dialog.close();await refresh();
    notify(typeof success==='function'?success(result):success);}
  catch(e){if(dialog.open&&error)error.textContent=e.message;else notify(e.message,true);}
  finally{busy=false;buttons.forEach(b=>b.disabled=false);}
}
document.addEventListener('submit',async event=>{
  event.preventDefault();const form=event.target,data=Object.fromEntries(new FormData(form));
  if(form.id==='login'){
    const button=form.querySelector('button'),error=document.getElementById('login-error');button.disabled=true;error.textContent='';
    try{const result=await request('/api/auth/login','POST',data);token=result.token;sessionStorage.setItem('nimbusToken',token);await refresh();}
    catch(e){error.textContent=e.message;}finally{button.disabled=false;}return;
  }
  if(form.id==='create-form'){data.cpu=Number(data.cpu);data.ram=Number(data.ram);await mutate('/api/vms','POST',data,'Virtual machine created.');}
  if(form.id==='migrate-form')await mutate('/api/vms/'+form.dataset.id,'PATCH',{action:'migrate',targetHost:data.targetHost},'Virtual machine migrated.');
});
document.addEventListener('click',async event=>{
  const button=event.target.closest('[data-action]');if(!button)return;
  const {action,id,op}=button.dataset;
  if(action==='logout'){logout();return;}if(action==='close'){dialog.close();return;}
  if(action==='navigate'){page=button.dataset.page;render();return;}
  if(action==='refresh'){try{await refresh();notify('Console refreshed.');}catch(e){notify(e.message,true);}return;}
  if(action==='create')createDialog();
  if(action==='migrate')migrateDialog(state.vms.find(v=>v.id===id));
  if(action==='terminate')confirmDialog('Terminate VM','This action is permanent. The VM billing history will remain available.','confirm-terminate',id);
  if(action==='consolidate')confirmDialog('Consolidate hosts','Pack running VMs onto fewer hosts, power off empty hosts and estimate energy savings.','confirm-consolidate');
  if(action==='vm-action')await mutate('/api/vms/'+id,'PATCH',{action:op},op==='start'?'VM started.':'VM stopped.');
  if(action==='confirm-terminate')await mutate('/api/vms/'+id,'PATCH',{action:'terminate'},'VM terminated.');
  if(action==='confirm-consolidate')await mutate('/api/consolidate','POST',{},r=>'Consolidated '+r.before+' → '+r.after+' powered hosts; '+r.moved+' migrations, '+r.wattsSaved+' W estimated savings.');
});
document.addEventListener('input',event=>{
  if(event.target.id==='vm-filter'){filter=event.target.value;document.getElementById('vm-table').innerHTML=vmTable(filteredVMs());}
  if(['cpu','ram'].includes(event.target.id)){document.getElementById('rate').textContent=money(Number(document.getElementById('cpu').value)*state.config.CPU_RATE+Number(document.getElementById('ram').value)*state.config.RAM_RATE)+'/h';}
});
document.addEventListener('change',async event=>{
  const el=event.target;
  if(el.id==='status-filter'){statusFilter=el.value;document.getElementById('vm-table').innerHTML=vmTable(filteredVMs());}
  if(el.id==='bill-tenant'){billTenant=el.value;render();}
  if(el.id==='policy')await mutate('/api/settings','PATCH',{policy:el.value},'Placement policy updated.');
});
(async()=>{if(token){try{await refresh();}catch(e){logout();notify(e.message,true);}}else renderLogin();})();
