import {createHash} from 'node:crypto';
import {lstatSync,readFileSync,realpathSync,mkdirSync,writeFileSync} from 'node:fs';
import {isAbsolute,resolve,join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {inspectSharedCandidate} from './shared-ingress-plan.mjs';

const sha=b=>createHash('sha256').update(b).digest('hex');
const need=(v,code)=>{if(!v)throw Error(code);};
const names=['courses_production','courses_production_www'];
const fields=['request delete','resp_headers delete','user_id delete','err_trace delete','error delete','first_error delete','msg replace COURSES_PROXY_EVENT'];
function logBlock(name,namespace){return ` log ${name} {\n${namespace?`  include ${namespace}\n`:''}  output stdout\n  format filter {\n   wrap json\n   fields {\n${fields.map(f=>'    '+f).join('\n')}\n   }\n  }\n }\n`;}

/** This production planner only prepares a candidate; it never writes or reloads the live proxy. */
export function productionCaddyCandidate(existing,{domain,expectedSha256,storageEnabled=false}){
 need(typeof existing==='string'&&Buffer.byteLength(existing)<=1024*1024&&/^[a-f0-9]{64}$/.test(expectedSha256)&&sha(existing)===expectedSha256,'PRODUCTION_INGRESS_CURRENT_HASH_MISMATCH');
 need(domain==='chatgpt-courses.com','PRODUCTION_INGRESS_AUTHORIZED_DOMAIN_REQUIRED');
 need(typeof storageEnabled==='boolean','PRODUCTION_INGRESS_STORAGE_FLAG_INVALID');
 need(!/(?:^|[\s,])(?:https?:\/\/)?(?:www\.)?chatgpt-courses\.com(?:[\s:{,]|$)/m.test(existing)&&!existing.includes('courses_production'),'PRODUCTION_INGRESS_ALREADY_PRESENT');
 const opening=/^(?:\uFEFF)?(?:(?:[ \t]*#[^\n]*|[ \t]*)\r?\n)*[ \t]*\{[ \t]*\r?\n/u.exec(existing);
 need(opening,'PRODUCTION_INGRESS_GLOBAL_BLOCK_REQUIRED');
 const extra=names.map(name=>logBlock(name+'_errors','http.log.error.'+name)).join('');
 const web=` @api path /api/v1 /api/v1/*\n request_body @api {\n  max_size 65536\n }\n reverse_proxy courses-production-web:3000 {\n  header_up -Forwarded\n  header_up -X-Forwarded-For\n  transport http {\n   dial_timeout 3s\n   response_header_timeout 35s\n  }\n }\n`;
 const objects=` @production_objects path /courses-editorial-production /courses-editorial-production/* /courses-personal-production /courses-personal-production/*\n handle @production_objects {\n  request_body {\n   max_size 10485760\n  }\n  header Cache-Control no-store\n  reverse_proxy courses-production-s3:8333 {\n   header_up -Cookie\n   header_up -Authorization\n   header_up -X-CSRF-TOKEN\n   header_up -X-XSRF-TOKEN\n   header_up -Forwarded\n   header_up -X-Forwarded-For\n   header_down -Set-Cookie\n   header_down -Access-Control-Allow-Credentials\n   transport http {\n    dial_timeout 3s\n    response_header_timeout 35s\n   }\n  }\n }\n`;
 const root=`\n${domain} {\n header {\n  -Server\n  Strict-Transport-Security "max-age=31536000"\n  X-Content-Type-Options nosniff\n  Referrer-Policy no-referrer\n }\n${logBlock(names[0])}${storageEnabled?objects+' handle {\n'+web+' }\n':web}}\n`;
 const www=`\nwww.${domain} {\n header {\n  -Server\n  Strict-Transport-Security "max-age=31536000"\n  X-Content-Type-Options nosniff\n  Referrer-Policy no-referrer\n }\n${logBlock(names[1])} redir https://${domain}{uri} 308\n}\n`;
 return existing.slice(0,opening[0].length)+extra+existing.slice(opening[0].length)+root+www;
}

export function inspectProductionCandidate(before,after){
 const checked=inspectSharedCandidate(before,after,names);
 const prior=before.logging?.logs??{},next=after.logging?.logs??{};
 for(const [name,logger]of Object.entries(prior)){
  if(name==='default'){
   const old=structuredClone(logger),current=structuredClone(next[name]);
   const exclusions=current.exclude??[];need((old.exclude??[]).every(v=>exclusions.includes(v)),'PRODUCTION_INGRESS_EXISTING_LOGGER_CHANGED');
   delete old.exclude;delete current.exclude;need(JSON.stringify(old)===JSON.stringify(current),'PRODUCTION_INGRESS_EXISTING_LOGGER_CHANGED');
  }else need(JSON.stringify(logger)===JSON.stringify(next[name]),'PRODUCTION_INGRESS_EXISTING_LOGGER_CHANGED');
 }
 const hostRoutes=Object.values(after.apps?.http?.servers??{}).flatMap(s=>s.routes??[]);
 const own=hostRoutes.filter(r=>r.match?.some(m=>m.host?.some(h=>['chatgpt-courses.com','www.chatgpt-courses.com'].includes(h))));
 need(own.length===2,'PRODUCTION_INGRESS_TWO_HOSTS_REQUIRED');
 need(hostRoutes.length===Object.values(before.apps?.http?.servers??{}).flatMap(s=>s.routes??[]).length+2,'PRODUCTION_INGRESS_UNEXPECTED_ROUTE_CHANGE');
 const previousServers=Object.values(before.apps?.http?.servers??{}),nextServers=Object.values(after.apps?.http?.servers??{});
 need(previousServers.length===nextServers.length,'PRODUCTION_INGRESS_SERVER_GRAPH_CHANGED');
 const listen=s=>JSON.stringify([...(s.listen??[])].sort()),owned=r=>own.includes(r);
 for(const server of previousServers){
  const matches=nextServers.filter(s=>listen(s)===listen(server));need(matches.length===1,'PRODUCTION_INGRESS_SERVER_GRAPH_CHANGED');
  const next=matches[0];
  need(JSON.stringify(next.routes.filter(r=>!owned(r)))===JSON.stringify(server.routes??[]),'PRODUCTION_INGRESS_EXISTING_ROUTE_ORDER_CHANGED');
  const oldSettings=structuredClone(server),newSettings=structuredClone(next);delete oldSettings.routes;delete newSettings.routes;
  const oldNames=oldSettings.logs?.logger_names??{},newNames=newSettings.logs?.logger_names??{};
  for(const [host,names]of Object.entries(oldNames))need(JSON.stringify(newNames[host])===JSON.stringify(names),'PRODUCTION_INGRESS_EXISTING_SERVER_LOGGER_CHANGED');
  need(Object.keys(newNames).every(host=>Object.hasOwn(oldNames,host)||['chatgpt-courses.com','www.chatgpt-courses.com'].includes(host)),'PRODUCTION_INGRESS_UNEXPECTED_SERVER_LOGGER');
  if(oldSettings.logs)delete oldSettings.logs.logger_names;if(newSettings.logs)delete newSettings.logs.logger_names;
  need(JSON.stringify(oldSettings)===JSON.stringify(newSettings),'PRODUCTION_INGRESS_SERVER_SETTINGS_CHANGED');
 }
 return {...checked,existingLoggersPreserved:true,productionHosts:2};
}

function adapt(container,input){
 const r=spawnSync('docker',['exec','-i',container,'caddy','adapt','--config','-','--adapter','caddyfile'],{input,encoding:'utf8',maxBuffer:4*1024*1024,timeout:30000,windowsHide:true});
 need(!r.error&&r.status===0,'PRODUCTION_INGRESS_ADAPT_FAILED');return JSON.parse(r.stdout);
}
export function planProductionIngress(options){
 const current=resolve(options.current),out=resolve(options.outputDirectory);
 need(isAbsolute(options.current)&&isAbsolute(options.outputDirectory)&&realpathSync(current)===current&&lstatSync(current).isFile()&&!lstatSync(current).isSymbolicLink(),'PRODUCTION_INGRESS_REGULAR_FILE_REQUIRED');
 need(/^[A-Za-z0-9][A-Za-z0-9_.-]{0,120}$/.test(options.caddyContainer),'PRODUCTION_INGRESS_CONTAINER_REQUIRED');
 const before=readFileSync(current,'utf8'),candidate=productionCaddyCandidate(before,options);
 const checks=inspectProductionCandidate(adapt(options.caddyContainer,before),adapt(options.caddyContainer,candidate));
 mkdirSync(out,{mode:0o700});
 for(const [name,text]of [['Caddyfile.before',before],['Caddyfile.candidate',candidate]])writeFileSync(join(out,name),text,{flag:'wx',mode:0o600});
 const receipt={schemaVersion:1,result:'prepared-only',originalSha256:sha(before),candidateSha256:sha(candidate),...checks,syntaxAdapted:true,liveFileWritten:false,proxyReloaded:false,networkChanged:false,productionDeployed:false};
 writeFileSync(join(out,'plan.json'),JSON.stringify(receipt,null,2)+'\n',{flag:'wx',mode:0o600});return receipt;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{
  const [action,...args]=process.argv.slice(2),options={},keys={'--current':'current','--output-directory':'outputDirectory','--caddy-container':'caddyContainer','--domain':'domain','--expected-sha256':'expectedSha256','--storage-enabled':'storageEnabled'};
  need(action==='plan'&&[10,12].includes(args.length),'PRODUCTION_INGRESS_ARGUMENTS_INVALID');
  for(let i=0;i<args.length;i+=2){need(keys[args[i]]&&args[i+1]&&options[keys[args[i]]]===undefined,'PRODUCTION_INGRESS_ARGUMENTS_INVALID');options[keys[args[i]]]=args[i+1];}
  if(options.storageEnabled!==undefined){need(['true','false'].includes(options.storageEnabled),'PRODUCTION_INGRESS_STORAGE_FLAG_INVALID');options.storageEnabled=options.storageEnabled==='true';}
  console.log(JSON.stringify(planProductionIngress(options)));
 }catch(e){console.error(/^PRODUCTION_INGRESS_[A-Z_]+$/.test(e.message??'')?e.message:'PRODUCTION_INGRESS_NOT_VALIDATED');process.exitCode=1;}
}
