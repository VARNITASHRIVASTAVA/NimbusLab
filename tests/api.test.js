const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const {createApp}=require('../backend/server'),{localStore}=require('../backend/store'),C=require('../backend/config');
test('HTTP end-to-end: session checks, persistence, lifecycle and concurrent capacity',async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'nimbus-'));
 const filename=path.join(dir,'state.json');
 const store=localStore(filename);
 const env={JWT_SECRET:'test-secret-'.repeat(5),ADMIN_PASSWORD:'Admin-test-123',TENANT1_PASSWORD:'Tenant1-test-123',TENANT2_PASSWORD:'Tenant2-test-123',ROLL_NO:'TEST-ROLL',GIT_COMMIT:'test-commit'};
 const server=createApp(store,env).listen(0,'127.0.0.1');
 await new Promise(r=>server.once('listening',r));
 const base='http://127.0.0.1:'+server.address().port;
 async function api(url,method='GET',token,body){
   const response=await fetch(base+url,{method,headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});
   return {status:response.status,data:await response.json()};
 }
 try{
   assert.equal((await api('/health')).data.commit,'test-commit');
   assert.equal((await api('/api/vms')).status,401);
   assert.equal((await api('/api/auth/login','POST',null,{username:'admin',password:'bad'})).status,401);
   const login=async(id)=> (await api('/api/auth/login','POST',null,{username:id,password:env[({admin:'ADMIN_PASSWORD',tenant1:'TENANT1_PASSWORD',tenant2:'TENANT2_PASSWORD'})[id]]})).data.token;
   const a=await login('admin'),t1=await login('tenant1'),t2=await login('tenant2');
   assert.ok(a&&t1&&t2);
   assert.equal((await api('/api/hosts','GET',t1)).status,403);
   assert.equal((await api('/api/tenants/tenant1/bill','GET',t2)).status,403);
   assert.equal((await api('/api/vms','GET',a+'x')).status,401);
   const requests=await Promise.all(Array.from({length:6},(_,i)=>api('/api/vms','POST',t1,{name:'VM-'+i,cpu:24,ram:32,image:C.OS_IMAGES[0],tenant:'tenant2'})));
   assert.equal(requests.filter(x=>x.status===201).length,4);
   assert.equal(requests.filter(x=>x.status===409).length,2);
   const v=requests.find(x=>x.status===201).data;
   assert.equal((await api('/api/vms','GET',t2)).data.length,0);
   assert.equal((await api('/api/vms/'+v.id,'PATCH',t2,{action:'stop'})).status,404);
   assert.equal((await api('/api/vms/'+v.id,'PATCH',t1,{action:'stop'})).status,200);
   assert.equal((await api('/api/vms/'+v.id,'PATCH',t1,{action:'start'})).status,200);
   assert.equal((await api('/api/vms/'+v.id,'PATCH',t1,{action:'terminate'})).status,200);
   const stored=await localStore(filename).read();assert.equal(stored.vms.length,4);
   assert.equal(stored.vms.find(x=>x.id===v.id).status,'Terminated');
   assert.equal((await api('/api/dashboard','GET',a)).status,200);
   assert.equal((await api('/api/tenants/tenant1/bill','GET',t1)).data.lines.length,4);
   assert.equal((await api('/api/consolidate','POST',t1,{})).status,403);
   assert.equal((await api('/api/settings','PATCH',a,{policy:'First-Fit'})).status,200);
   assert.equal((await api('/api/consolidate','POST',a,{})).status,200);
   assert.equal((await api('/api/history','GET',a)).status,200);
 }finally{await new Promise(r=>server.close(r));await fs.rm(dir,{recursive:true,force:true});}
});
