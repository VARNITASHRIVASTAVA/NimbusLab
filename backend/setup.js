const fs=require('node:fs');
const {randomBytes}=require('node:crypto');
const path=require('node:path');
const env=path.join(__dirname,'..','.env');
if(fs.existsSync(env)){console.log('.env already exists. Keeping your settings.');process.exit(0);}
const pw=()=>randomBytes(9).toString('base64url');
const values={PORT:'5000',STORE:'local',MONGO_URI:'',MONGO_DB:'nimbuslab',JWT_SECRET:randomBytes(32).toString('hex'),ADMIN_PASSWORD:pw(),TENANT1_PASSWORD:pw(),TENANT2_PASSWORD:pw(),ROLL_NO:'YOUR_ROLL_NUMBER',FRONTEND_ORIGIN:''};
fs.writeFileSync(env,Object.entries(values).map(([k,v])=>k+'='+v).join('\n')+'\n',{flag:'wx',mode:0o600});
console.log('Created .env with unique practice login passwords. Open .env in VS Code to see them.');
