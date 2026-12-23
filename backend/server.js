const express=require('express');
const crypto=require('node:crypto');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const C=require('./config');
const E=require('./engine');
const {localStore,mongoStore}=require('./store');
const root=path.join(__dirname,'..');
const accounts=[{id:'admin',name:'Cloud administrator',role:'admin',env:'ADMIN_PASSWORD'},{id:'tenant1',name:'CSE Lab',role:'tenant',env:'TENANT1_PASSWORD'},{id:'tenant2',name:'AI & ML Lab',role:'tenant',env:'TENANT2_PASSWORD'}];
const tenants=accounts.filter(a=>a.role==='tenant').map(({id,name})=>({id,name}));
const safeAccount=({id,name,role})=>({id,name,role});
const digest=(password,salt)=>crypto.scryptSync(password,salt,32);
const fail=(msg,status)=>{throw new E.DomainError(msg,status);};
const equal=(a,b)=>a.length===b.length&&crypto.timingSafeEqual(a,b);
function makeAuth(env) {
  if(!env.JWT_SECRET||env.JWT_SECRET.length<32) throw new Error('JWT_SECRET must contain at least 32 characters.');
  const credentials=accounts.map(a=>{
    const password=env[a.env];
    if(!password||password.length<8) throw new Error(a.env+' must contain at least 8 characters.');
    const salt=crypto.randomBytes(16);return {...a,salt,hash:digest(password,salt)};
  });
  const sign=data=>crypto.createHmac('sha256',env.JWT_SECRET).update(data).digest('base64url');
  function login(id,password) {
    const a=credentials.find(x=>x.id===id);
    if(!a||typeof password!=='string'||password.length>200||!equal(digest(password,a.salt),a.hash)) fail('Invalid username or password.',401);
    // Compact HMAC-signed token, not a JWT. No password or mutable state in token.
    const data=Buffer.from(JSON.stringify({sub:a.id,exp:Date.now()+8*3600000})).toString('base64url');
    return {user:safeAccount(a),token:data+'.'+sign(data)};
  }
  function authenticate(req,res,next) {
    try{
      const token=req.headers.authorization?.match(/^Bearer (\S+)$/)?.[1];
      if(!token)fail('Please sign in.',401);
      const [data,sig,...extra]=token.split('.');
      if(!data||!sig||extra.length||!equal(Buffer.from(sig),Buffer.from(sign(data))))fail('Invalid session. Sign in again.',401);
      const p=JSON.parse(Buffer.from(data,'base64url').toString());
      const a=accounts.find(x=>x.id===p.sub);
      if(!a||!Number.isFinite(p.exp)||p.exp<Date.now())fail('Session expired. Sign in again.',401);
      req.actor=safeAccount(a);next();
    }catch(e){next(e instanceof E.DomainError?e:new E.DomainError('Invalid session.',401));}
  }
  return {login,authenticate};
}
function getCommit(env){
  if(env.RENDER_GIT_COMMIT)return env.RENDER_GIT_COMMIT;
  if(env.GIT_COMMIT)return env.GIT_COMMIT;
  try{return execFileSync('git',['rev-parse','HEAD'],{cwd:root,stdio:['ignore','pipe','ignore']}).toString().trim();}
  catch{return 'local-development';}
}
function createApp(store,env=process.env) {
  const app=express(),auth=makeAuth(env),commit=getCommit(env);
  app.disable('x-powered-by');
  app.use((req,res,next)=>{
    res.set('X-Content-Type-Options','nosniff');
    res.set('Referrer-Policy','no-referrer');
    res.set('X-Frame-Options','DENY');
    res.set('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'"+(env.FRONTEND_ORIGIN?' '+env.FRONTEND_ORIGIN:'')+"; object-src 'none'; base-uri 'self'");
    if(req.path.startsWith('/api')||req.path==='/health')res.set('Cache-Control','no-store');
    const origin=req.get('Origin');
    if(origin&&origin===env.FRONTEND_ORIGIN){
      res.set('Access-Control-Allow-Origin',origin);res.set('Vary','Origin');
      res.set('Access-Control-Allow-Headers','Authorization, Content-Type');
      res.set('Access-Control-Allow-Methods','GET, POST, PATCH, OPTIONS');
    }
    if(req.method==='OPTIONS')return res.sendStatus(204);
    next();
  });
  app.use(express.json({limit:'24kb'}));
  app.get('/health',async(req,res)=>{
    await store.read();
    res.json({roll_no:env.ROLL_NO||'YOUR_ROLL_NUMBER',problem:1,commit,database:store.mode,status:'ok'});
  });
  // Modest per-instance protection against repeated password attempts.
  // This ephemeral map never stores application data.
  const attempts=new Map();
  app.post('/api/auth/login',(req,res)=>{
    const now=Date.now(),key=req.ip||'unknown';
    for(const [k,v] of attempts)if(v.until<=now)attempts.delete(k);
    const a=attempts.get(key)||{count:0,until:now+60000};
    if(a.count>=15)fail('Too many login requests. Try in one minute.',429);
    a.count++; if(attempts.size<10000||attempts.has(key))attempts.set(key,a);
    res.json(auth.login(req.body?.username,req.body?.password));
  });
  app.use('/api',auth.authenticate);
  app.get('/api/me',(req,res)=>res.json(req.actor));
  app.get('/api/config',(req,res)=>res.json({config:C,tenants:req.actor.role==='admin'?tenants:tenants.filter(t=>t.id===req.actor.id),mode:store.mode}));
  app.get('/api/hosts',async(req,res)=>{E.admin(req.actor);res.json(E.hosts(await store.read()));});
  app.get('/api/vms',async(req,res)=>res.json((await store.read()).vms.filter(v=>E.owns(req.actor,v))));
  app.post('/api/vms',async(req,res)=>res.status(201).json(await store.mutate(s=>E.createVM(s,req.actor,req.body||{}))));
  app.patch('/api/vms/:id',async(req,res)=>res.json(await store.mutate(s=>E.changeVM(s,req.actor,req.params.id,req.body||{}))));
  app.get('/api/tenants/:id/bill',async(req,res)=>res.json(E.bill(await store.read(),req.actor,req.params.id)));
  app.get('/api/events',async(req,res)=>{
    const s=await store.read();
    res.json(s.events.filter(e=>req.actor.role==='admin'||e.tenant===req.actor.id).slice(-200).reverse());
  });
  app.get('/api/settings',async(req,res)=>res.json({policy:(await store.read()).policy}));
  app.patch('/api/settings',async(req,res)=>res.json(await store.mutate(s=>E.setPolicy(s,req.actor,req.body?.policy))));
  app.get('/api/history',async(req,res)=>{E.admin(req.actor);res.json((await store.read()).history);});
  app.post('/api/consolidate',async(req,res)=>res.json(await store.mutate(s=>E.consolidate(s,req.actor))));
  app.get('/api/dashboard',async(req,res)=>{
    // Single consistent read for the UI.
    const s=await store.read();
    const isAdmin=req.actor.role==='admin', now=Date.now();
    res.json({
      user:req.actor,mode:store.mode,config:C,policy:s.policy,
      tenants:isAdmin?tenants:tenants.filter(t=>t.id===req.actor.id),
      hosts:isAdmin?E.hosts(s):[],
      vms:s.vms.filter(v=>E.owns(req.actor,v)),
      events:s.events.filter(e=>isAdmin||e.tenant===req.actor.id).slice(-200).reverse(),
      history:isAdmin?s.history:[],
      bills:tenants.filter(t=>isAdmin||t.id===req.actor.id).map(t=>E.bill(s,req.actor,t.id,now)),
      asOf:now
    });
  });
  app.use('/api',(req,res)=>res.status(404).json({error:'API route not found.'}));
  app.use(express.static(path.join(root,'frontend'),{index:'index.html'}));
  app.use((req,res)=>res.status(404).json({error:'Not found.'}));
  app.use((err,req,res,next)=>{
    if(res.headersSent)return next(err);
    const status=err.status||500;
    if(status>=500)console.error('Request failed:',err.message);
    res.status(status).json({error:status>=500&&!(err instanceof E.DomainError)?'Server or database unavailable. Try again.':err.message});
  });
  return app;
}
async function start(){
  const env=process.env;
  if(env.STORE!=='local'&&env.STORE!=='mongodb')throw new Error('Set STORE=local or STORE=mongodb in environment.');
  if(env.RENDER&&env.STORE!=='mongodb')throw new Error('Cloud deployment requires STORE=mongodb.');
  if(env.STORE==='mongodb'&&!env.MONGO_URI)throw new Error('MONGO_URI is required in cloud mode.');
  const store=env.STORE==='mongodb'?await mongoStore(env.MONGO_URI,env.MONGO_DB||'nimbuslab'):localStore(path.join(root,'data','state.json'));
  const app=createApp(store,env);
  const port=Number(env.PORT||5000);
  app.listen(port,()=>console.log('NimbusLab ready at http://localhost:'+port+' ('+store.mode+')'));
}
if(require.main===module)start().catch(e=>{console.error(e.message);process.exit(1);});
module.exports={createApp,makeAuth};
