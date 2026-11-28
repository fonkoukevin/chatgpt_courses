import {createHash,createHmac} from 'node:crypto';
import {readFileSync,lstatSync,writeFileSync} from 'node:fs';
import {isIP} from 'node:net';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
const sha=b=>createHash('sha256').update(b).digest('hex'),hmac=(key,text)=>createHmac('sha256',key).update(text).digest();
const need=(v,c)=>{if(!v)throw Error(c);};
const buckets=['courses-editorial-production','courses-personal-production'];
const encode=s=>encodeURIComponent(s).replace(/[!'()*]/g,c=>'%'+c.charCodeAt(0).toString(16).toUpperCase());
export function verifyProductionStorageTarget(facts,endpoint){
 const url=new URL(endpoint),networks=Object.keys(facts.networks??{}).sort();
 need(facts.project==='courses-production'&&facts.service==='s3'&&facts.image==='chrislusf/seaweedfs:4.52@sha256:57877e32bb90073b37dc109b438ba66e84fd5ed9ced5f5c04f56444ef243ce59'&&facts.state==='running'&&facts.health==='healthy','PRODUCTION_STORAGE_CONTAINER_IDENTITY_REQUIRED');
 need(JSON.stringify(networks)===JSON.stringify(['courses-production-ingress','courses-production_production_objects'])&&url.protocol==='http:'&&url.hostname===facts.networks['courses-production_production_objects'].IPAddress&&url.port==='8333'&&url.pathname==='/'&&!url.search&&!url.hash&&!url.username&&!url.password,'PRODUCTION_STORAGE_ENDPOINT_IDENTITY_MISMATCH');
 need(Array.isArray(facts.mounts)&&facts.mounts.filter(m=>m.Destination==='/data').length===1&&facts.mounts.some(m=>m.Destination==='/data'&&m.Type==='volume'&&m.Name==='courses-production_production_s3_data'&&m.RW===true),'PRODUCTION_STORAGE_VOLUME_IDENTITY_REQUIRED');
 return {containerIdentityChecked:true,privateNetworkEndpointMatched:true,isolatedProductionVolumeChecked:true};
}
// Header signing checked against the published AWS S3 SigV4 reference vectors:
// https://docs.aws.amazon.com/AmazonS3/latest/developerguide/sig-v4-header-based-auth.html
export function signS3Request({method,url,body='',accessKey,secretKey,amzDate,headers={}}){
 const target=new URL(url),hash=sha(body),custom={};
 for(const [name,value]of Object.entries(headers)){const key=name.toLowerCase();need(/^[a-z0-9-]+$/.test(key)&&!Object.hasOwn(custom,key)&&!['host','x-amz-date','x-amz-content-sha256','authorization'].includes(key),'PRODUCTION_STORAGE_SIGNING_HEADERS_INVALID');custom[key]=value;}
 const values={...custom,host:target.host,'x-amz-content-sha256':hash,'x-amz-date':amzDate};
 need(/^[A-Z]+$/.test(method)&&/^\d{8}T\d{6}Z$/.test(amzDate),'PRODUCTION_STORAGE_SIGNING_INPUT_INVALID');
 const keys=Object.keys(values).sort(),signed=keys.join(';'),canonicalHeaders=keys.map(k=>k.toLowerCase()+':'+String(values[k]).trim().replace(/\s+/g,' ')+'\n').join('');
 const query=[...target.searchParams.entries()].map(([k,v])=>[encode(k),encode(v)]).sort(([a,b],[c,d])=>a<c?-1:a>c?1:b<d?-1:b>d?1:0).map(([k,v])=>k+'='+v).join('&');
 const canonical=[method,target.pathname,query,canonicalHeaders,signed,hash].join('\n'),scope=amzDate.slice(0,8)+'/us-east-1/s3/aws4_request';
 const key=hmac(hmac(hmac(hmac('AWS4'+secretKey,amzDate.slice(0,8)),'us-east-1'),'s3'),'aws4_request');
 const signature=hmac(key,['AWS4-HMAC-SHA256',amzDate,scope,sha(canonical)].join('\n')).toString('hex');
 return {...values,authorization:`AWS4-HMAC-SHA256 Credential=${accessKey}/${scope},SignedHeaders=${signed},Signature=${signature}`};
}
export async function initializeProductionStorage({endpoint,accessKey,secretKey,request=fetch}){
 const base=new URL(endpoint);need(base.protocol==='http:'&&isIP(base.hostname)===4&&/^(?:10\.|172\.(?:1[6-9]|2\d|3[01])\.|192\.168\.)/.test(base.hostname)&&base.port==='8333'&&base.pathname==='/'&&!base.search&&!base.hash&&!base.username&&!base.password,'PRODUCTION_STORAGE_PRIVATE_ENDPOINT_REQUIRED');
 const calls=[];
 const send=async(method,path,body='',anonymous=false)=>{
  const url=base.origin+path,amzDate=new Date().toISOString().replace(/[-:]|\.\d{3}/g,'');
  const headers=anonymous?{}:signS3Request({method,url,body,accessKey,secretKey,amzDate});
  const response=await request(url,{method,headers,body:method==='PUT'?body:undefined,redirect:'error',signal:AbortSignal.timeout(15000)});
  const text=await response.text();need(Buffer.byteLength(text)<=262144,'PRODUCTION_STORAGE_RESPONSE_TOO_LARGE');calls.push({method,path:path.split('?')[0],anonymous,status:response.status});
  return {status:response.status,text};
 };
 const before=await send('GET','/');need(before.status===200&&/<Buckets\s*\/\s*>|<Buckets>\s*<\/Buckets>/.test(before.text),'PRODUCTION_STORAGE_NEW_EMPTY_SERVICE_REQUIRED');
 const cors='<CORSConfiguration><CORSRule><AllowedOrigin>https://chatgpt-courses.com</AllowedOrigin><AllowedMethod>GET</AllowedMethod><AllowedMethod>PUT</AllowedMethod><AllowedMethod>HEAD</AllowedMethod><AllowedHeader>Content-Type</AllowedHeader><ExposeHeader>ETag</ExposeHeader><MaxAgeSeconds>300</MaxAgeSeconds></CORSRule></CORSConfiguration>';
 for(const bucket of buckets){
  const created=await send('PUT','/'+bucket);need(created.status===200,'PRODUCTION_STORAGE_BUCKET_CREATION_UNCONFIRMED');
  const configured=await send('PUT','/'+bucket+'?cors=',cors);need(configured.status===200,'PRODUCTION_STORAGE_CORS_WRITE_UNCONFIRMED');
  const checked=await send('GET','/'+bucket+'?cors=');
  const tags=name=>[...checked.text.matchAll(new RegExp('<'+name+'>([^<]*)</'+name+'>','g'))].map(m=>m[1]).sort();
  need(checked.status===200&&(checked.text.match(/<CORSRule>/g)??[]).length===1&&JSON.stringify(tags('AllowedOrigin'))===JSON.stringify(['https://chatgpt-courses.com'])&&JSON.stringify(tags('AllowedMethod'))===JSON.stringify(['GET','HEAD','PUT'])&&JSON.stringify(tags('AllowedHeader'))===JSON.stringify(['Content-Type'])&&JSON.stringify(tags('ExposeHeader'))===JSON.stringify(['ETag'])&&JSON.stringify(tags('MaxAgeSeconds'))===JSON.stringify(['300'])&&!checked.text.includes('AllowCredentials'),'PRODUCTION_STORAGE_CORS_READ_UNCONFIRMED');
  const anonymous=await send('GET','/'+bucket+'?list-type=2','',true);need(anonymous.status===403,'PRODUCTION_STORAGE_ANONYMOUS_BUCKET_ACCESS');
 }
 return {schemaVersion:1,result:'initialized-and-checked',buckets:2,corsOrigin:'https://chatgpt-courses.com',anonymousListDenied:true,calls,automaticRetry:false,existingDataDeleted:false};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{
  const [action,file]=process.argv.slice(2);need(action==='initialize'&&file&&process.argv.length===4,'PRODUCTION_STORAGE_EXPLICIT_INITIALIZE_REQUIRED');
  const stat=lstatSync(file);need(stat.isFile()&&!stat.isSymbolicLink()&&(process.platform!=='linux'||(stat.mode&0o077)===0),'PRODUCTION_STORAGE_PRIVATE_INPUT_REQUIRED');
  const p=JSON.parse(readFileSync(file,'utf8'));need(p.environment==='production'&&p.project==='courses-production'&&p.expectedNewEmptyService===true&&p.origin==='https://chatgpt-courses.com','PRODUCTION_STORAGE_TARGET_REQUIRED');
  const root='/home/plumora/chatgpt-courses/production';
  need(p.accessKeyFile===root+'/secrets/production-s3-access-key'&&p.secretKeyFile===root+'/secrets/production-s3-secret-key'&&typeof p.receiptFile==='string'&&p.receiptFile.startsWith(root+'/private/')&&!p.receiptFile.includes('/../'),'PRODUCTION_STORAGE_TARGET_PATH_REQUIRED');
  const template='{"project":{{json (index .Config.Labels "com.docker.compose.project")}},"service":{{json (index .Config.Labels "com.docker.compose.service")}},"image":{{json .Config.Image}},"state":{{json .State.Status}},"health":{{json .State.Health.Status}},"networks":{{json .NetworkSettings.Networks}},"mounts":{{json .Mounts}}}';
  const actual=JSON.parse(execFileSync('docker',['inspect','--format',template,'courses-production-s3-1'],{encoding:'utf8',timeout:15000,stdio:['ignore','pipe','pipe']}));
  const target=verifyProductionStorageTarget(actual,p.endpoint);
  const secret=path=>{const s=lstatSync(path);need(s.isFile()&&!s.isSymbolicLink(),'PRODUCTION_STORAGE_SECRET_FILE_REQUIRED');const text=readFileSync(path,'utf8');need(text.length>=24&&text.length<=512&&!/[\r\n\0]/.test(text),'PRODUCTION_STORAGE_SECRET_INVALID');return text;};
  const receipt={...await initializeProductionStorage({endpoint:p.endpoint,accessKey:secret(p.accessKeyFile),secretKey:secret(p.secretKeyFile)}),...target};
  writeFileSync(p.receiptFile,JSON.stringify(receipt,null,2)+'\n',{flag:'wx',mode:0o600});console.log(JSON.stringify({result:receipt.result,buckets:receipt.buckets,anonymousListDenied:true}));
 }catch(e){console.error(/^PRODUCTION_STORAGE_[A-Z_]+$/.test(e.message??'')?e.message:'PRODUCTION_STORAGE_OUTCOME_UNCONFIRMED');process.exitCode=1;}
}
