import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {productionCaddyCandidate,inspectProductionCandidate} from '../../scripts/deployment/production-ingress-plan.mjs';
const existing='# operator source\n{\n email operator@example.invalid\n}\nstaging.chatgpt-courses.com {\n respond "staging"\n}\n';
const opts={domain:'chatgpt-courses.com',expectedSha256:createHash('sha256').update(existing).digest('hex')};
test('production candidate preserves operator bytes, has isolated upstream and canonical www redirect',()=>{
 const candidate=productionCaddyCandidate(existing,opts);
 assert(candidate.includes(existing.slice(existing.indexOf('{\n')+2)));
 assert(candidate.includes('reverse_proxy courses-production-web:3000'));
 assert(candidate.includes('redir https://chatgpt-courses.com{uri} 308'));
 assert(!candidate.includes('noindex'));assert(!candidate.includes('handle_path'));
 assert.equal((candidate.match(/request delete/g)??[]).length,4);
});
test('production candidate refuses changed source, other domains and existing production blocks',()=>{
 assert.throws(()=>productionCaddyCandidate(existing+'# drift',opts),/HASH_MISMATCH/);
 for(const domain of ['other.example.com','staging.chatgpt-courses.com','chatgpt-courses.com\nmalicious'])assert.throws(()=>productionCaddyCandidate(existing,{...opts,domain}),/AUTHORIZED_DOMAIN_REQUIRED/);
 const duplicate=productionCaddyCandidate(existing,opts);
 assert.throws(()=>productionCaddyCandidate(duplicate,{...opts,expectedSha256:createHash('sha256').update(duplicate).digest('hex')}),/ALREADY_PRESENT/);
});
test('same-origin objects preserve bucket paths and strip session and authorization headers from storage',()=>{
 const candidate=productionCaddyCandidate(existing,{...opts,storageEnabled:true});
 for(const pattern of ['path /courses-editorial-production /courses-editorial-production/* /courses-personal-production /courses-personal-production/*','reverse_proxy courses-production-s3:8333','header_up -Cookie','header_up -Authorization','header_up -X-CSRF-TOKEN','header_down -Set-Cookie','header_down -Access-Control-Allow-Credentials','header Cache-Control no-store'])assert(candidate.includes(pattern));
 assert(!candidate.includes('handle_path'));assert(!candidate.includes('uri strip_prefix'));
 assert.throws(()=>productionCaddyCandidate(existing,{...opts,storageEnabled:'true'}),/STORAGE_FLAG_INVALID/);
});
function fixture(){
 const route=host=>({match:[{host:[host]}],handle:[{handler:'static_response',body:'existing'}]});
 const prior=route('staging.chatgpt-courses.com');
 const before={apps:{http:{servers:{srv0:{routes:[prior,{match:[{path:['/health']}],handle:[{handler:'static_response',body:'original health'}]}]}}}},logging:{logs:{default:{level:'INFO',exclude:['old_namespace']},existing:{include:['admin.api'],encoder:{format:'json'}}}}};
 const after=structuredClone(before);after.apps.http.servers.srv0.routes.push(route('chatgpt-courses.com'),route('www.chatgpt-courses.com'));
 for(const name of ['courses_production','courses_production_www'])for(const [key,ns]of [[name,'http.log.access.'+name],[name+'_errors','http.log.error.'+name]]){
  after.logging.logs.default.exclude.push(ns);
  after.logging.logs[key]={include:[ns],encoder:{format:'filter',wrap:{format:'json'},fields:{...Object.fromEntries(['request','resp_headers','user_id','err_trace','error','first_error'].map(f=>[f,{filter:'delete'}])),msg:{filter:'replace',value:'COURSES_PROXY_EVENT'}}}};
 }
 return {before,after};
}
test('production inspection preserves routes and loggers and refuses raw log duplication',()=>{
 const {before,after}=fixture();assert.equal(inspectProductionCandidate(before,after).existingLoggersPreserved,true);
 for(const mutate of [a=>a.logging.logs.existing.encoder.format='console',a=>a.apps.http.servers.srv0.routes[0].handle[0].body='changed',a=>a.apps.http.servers.srv0.routes[1].handle[0].body='changed health',a=>a.apps.http.servers.srv0.routes.reverse(),a=>a.logging.logs.raw={},a=>delete a.logging.logs.courses_production_errors.encoder.fields.request,a=>a.apps.http.servers.srv0.routes.push({handle:[]})]){
  const copy=structuredClone(after);mutate(copy);assert.throws(()=>inspectProductionCandidate(before,copy));
 }
});
