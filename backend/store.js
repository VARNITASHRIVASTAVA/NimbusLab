// The entire small simulator state lives in a single MongoDB document.
// Compare-and-swap (revision) makes every mutation an atomic transaction.
// Local file mode exists only for offline practice and automated tests.
const fs=require('node:fs/promises');
const path=require('node:path');
const {newState,snapshot,DomainError}=require('./engine');

function initial(){const s=newState();snapshot(s);return s;}
function localStore(file) {
  let tail=Promise.resolve();
  async function read(){
    try{return JSON.parse(await fs.readFile(file,'utf8'));}
    catch(e){if(e.code==='ENOENT')return initial();throw e;}
  }
  function mutate(fn){
    const job=tail.then(async()=>{
      const s=await read(); const result=fn(s); s.revision++;
      await fs.mkdir(path.dirname(file),{recursive:true});
      const temp=file+'.tmp';await fs.writeFile(temp,JSON.stringify(s,null,2));await fs.rename(temp,file);
      return result;
    });
    tail=job.catch(()=>{});return job;
  }
  return {read,mutate,mode:'local',close:async()=>{}};
}
async function mongoStore(uri,dbName) {
  const {MongoClient}=require('mongodb');
  const client=new MongoClient(uri,{maxPoolSize:15,serverSelectionTimeoutMS:15000});
  await client.connect();
  const col=client.db(dbName).collection('simulator');
  try {
    await col.updateOne({_id:'nimbuslab'},{$setOnInsert:{...initial()}},{upsert:true});
  } catch (error) {
    // A second API instance may initialize the same unique document first.
    if (error.code!==11000) throw error;
  }
  async function read(){const {_id,...state}=await col.findOne({_id:'nimbuslab'});return state;}
  async function mutate(fn){
    for(let attempt=0;attempt<20;attempt++){
      const s=await read(), old=s.revision, result=fn(s); s.revision=old+1;
      const write=await col.replaceOne({_id:'nimbuslab',revision:old},{_id:'nimbuslab',...s});
      if(write.modifiedCount===1)return result;
      await new Promise(r=>setTimeout(r,5+Math.random()*25));
    }
    throw new DomainError('The simulator is busy. Please retry.',503);
  }
  return {read,mutate,mode:'mongodb',close:()=>client.close()};
}
module.exports={localStore,mongoStore};
