const test=require('node:test'),assert=require('node:assert/strict');
const E=require('../backend/engine'),C=require('../backend/config');
const admin={id:'admin',role:'admin'},t1={id:'tenant1',role:'tenant'},t2={id:'tenant2',role:'tenant'};
const req=(name,cpu=4,ram=8,tenant='tenant1')=>({name,cpu,ram,tenant,image:C.OS_IMAGES[0]});
const hr=3600000;
test('official capacity and default policy',()=>{
 const s=E.newState();assert.equal(s.policy,'Best-Fit');assert.equal(E.hosts(s).length,4);
 assert.equal(E.hosts(s)[0].totalCPU,24);assert.equal(E.hosts(s)[0].totalRAM,32);
});
test('best-fit packs; first-fit picks first eligible host',()=>{
 const s=E.newState();const first=E.createVM(s,t1,req('a',24,8));const second=E.createVM(s,t1,req('b',8,8));
 assert.equal(first.host,'host-1');assert.equal(second.host,'host-2');
 E.changeVM(s,t1,first.id,{action:'stop'});
 assert.equal(E.selectHost(s,4,4).id,'host-2');
 E.setPolicy(s,admin,'First-Fit');assert.equal(E.selectHost(s,4,4).id,'host-1');
});
test('full pool, strict validation, resource release and restart relocation',()=>{
 const s=E.newState();
 assert.throws(()=>E.createVM(s,t1,req('bad',0)),/vCPU/);
 assert.throws(()=>E.createVM(s,t1,req('bad',25)),/vCPU/);
 assert.throws(()=>E.createVM(s,t1,req('bad',1,33)),/RAM/);
 assert.throws(()=>E.createVM(s,t1,req('bad',1.5,2)),/integer/);
 const a=E.createVM(s,t1,req('full0',24,32));
 for(let i=1;i<4;i++)E.createVM(s,t1,req('full'+i,24,32));
 assert.throws(()=>E.createVM(s,t1,req('over')),/No host/);
 E.changeVM(s,t1,a.id,{action:'stop'});assert.equal(E.hosts(s)[0].freeRAM,32);
 E.createVM(s,t2,req('other',24,32));
 assert.throws(()=>E.changeVM(s,t1,a.id,{action:'start'}),/No host/);
 const b=s.vms.find(v=>v.host==='host-2');E.changeVM(s,t1,b.id,{action:'stop'});
 E.changeVM(s,t1,a.id,{action:'start'});assert.equal(a.host,'host-2');
 assert.ok(s.events.some(e=>e.type==='RELOCATE'));
 E.changeVM(s,t1,a.id,{action:'terminate'});
 assert.throws(()=>E.changeVM(s,t1,a.id,{action:'start'}),/terminated/);
});
test('RAM shortage gives specific rejection',()=>{
 const s=E.newState();for(let i=0;i<4;i++)E.createVM(s,t1,req('ram'+i,1,32));
 assert.throws(()=>E.createVM(s,t1,req('more',1,12)),/No host has 12 GB free RAM/);
});
test('migration checks destination and remains running',()=>{
 const s=E.newState();const v=E.createVM(s,t1,req('m'));
 E.createVM(s,t2,req('full',24,32));
 assert.throws(()=>E.changeVM(s,admin,v.id,{action:'migrate',targetHost:'host-2'}),/needs/);
 E.changeVM(s,admin,v.id,{action:'migrate',targetHost:'host-3'});
 assert.equal(v.host,'host-3');assert.equal(v.status,'Running');assert.equal(E.hosts(s)[0].usedCPU,0);
 assert.ok(s.events.some(e=>e.type==='MIGRATE'&&e.from==='host-1'&&e.to==='host-3'));
});
test('tenant isolation: spoofed owner, unauthorized migration and bills',()=>{
 const s=E.newState(),v=E.createVM(s,t1,req('x',4,8,'tenant2'));
 assert.equal(v.tenant,'tenant1');assert.throws(()=>E.changeVM(s,t2,v.id,{action:'stop'}),/not found/);
 assert.throws(()=>E.changeVM(s,t1,v.id,{action:'migrate',targetHost:'host-2'}),/Administrator/);
 assert.throws(()=>E.bill(s,t2,'tenant1'),/another tenant/);
 assert.throws(()=>E.setPolicy(s,t1,'First-Fit'),/Administrator/);
});
test('event meter bills five running hours, ignores stopped time and migration',()=>{
 const s=E.newState(),v=E.createVM(s,t1,req('meter'),0);
 E.changeVM(s,admin,v.id,{action:'migrate',targetHost:'host-2'},hr);
 E.changeVM(s,t1,v.id,{action:'stop'},2*hr);
 E.changeVM(s,t1,v.id,{action:'start'},4*hr);
 let b=E.bill(s,t1,'tenant1',7*hr);
 assert.equal(b.lines[0].hours,5);assert.equal(b.total,80);assert.equal(b.lines[0].periods.length,2);
 E.changeVM(s,t1,v.id,{action:'terminate'},7*hr);b=E.bill(s,t1,'tenant1',100*hr);assert.equal(b.total,80);
});
test('consolidation powers off empty hosts, preserves capacity and metering; wakes when needed',()=>{
 const s=E.newState(),a=E.createVM(s,t1,req('x'),0),b=E.createVM(s,t1,req('y'),0);
 E.changeVM(s,admin,b.id,{action:'migrate',targetHost:'host-3'},hr);
 const result=E.consolidate(s,admin,hr);
 assert.equal(result.after,1);assert.equal(result.wattsSaved,600);
 assert.equal(a.host,b.host);assert.equal(E.bill(s,admin,'tenant1',hr).total,32);
 const full=E.createVM(s,t1,req('large',24,32),2*hr);
 assert.notEqual(full.host,a.host);assert.equal(s.hosts.find(x=>x.id===full.host).powered,true);
 for(const host of E.hosts(s))assert.ok(host.freeCPU>=0&&host.freeRAM>=0);
 assert.ok(s.history.length>0);
});
