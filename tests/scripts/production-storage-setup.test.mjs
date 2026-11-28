import test from 'node:test';import assert from 'node:assert/strict';
import {signS3Request,initializeProductionStorage,verifyProductionStorageTarget} from '../../scripts/deployment/production-storage-setup.mjs';
const demo={accessKey:'AKIAIOSFODNN7EXAMPLE',secretKey:'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',amzDate:'20130524T000000Z',method:'GET'};
test('S3 header signer matches AWS published lifecycle and list-object reference signatures',()=>{
 for(const [url,signature]of [['https://examplebucket.s3.amazonaws.com/?lifecycle','fea454ca298b7da1c68078a5d1bdbfbbe0d65c699e0f91ac7a200a0136783543'],['https://examplebucket.s3.amazonaws.com/?prefix=J&max-keys=2','34b48302e7b5fa45bde8084f4b7868a86f0a534bc59db6670ed5711ef69dc6f7']])assert(signS3Request({...demo,url}).authorization.endsWith('Signature='+signature));
});
test('custom header names are canonicalized and duplicate or reserved headers are refused',()=>{
 assert(signS3Request({...demo,url:'https://examplebucket.s3.amazonaws.com/test.txt',headers:{Range:'bytes=0-9'}}).authorization.endsWith('Signature=f0e8bdb87c964420e857bd35b5d6ed310bd44f0170aba48dd91039c6036bdb41'));
 for(const headers of [{Range:'a',range:'b'},{Host:'other.invalid'},{Authorization:'unsafe'}])assert.throws(()=>signS3Request({...demo,url:'https://examplebucket.s3.amazonaws.com/',headers}),/SIGNING_HEADERS_INVALID/);
});
test('storage initializer refuses a nonempty service before any PUT and refuses public endpoints',async()=>{
 const calls=[];const request=async(url,options)=>(calls.push(options.method),new Response('<Buckets><Bucket><Name>preexisting</Name></Bucket></Buckets>',{status:200}));
 await assert.rejects(initializeProductionStorage({endpoint:'http://172.20.0.3:8333',...demo,request}),/NEW_EMPTY_SERVICE_REQUIRED/);assert.deepEqual(calls,['GET']);
 await assert.rejects(initializeProductionStorage({endpoint:'https://example.com',...demo,request}),/PRIVATE_ENDPOINT_REQUIRED/);
});
test('storage initialization never retries an ambiguous write',async()=>{
 let count=0;const request=async(url,options)=>{count++;if(options.method==='PUT')throw Error('connection dropped');return new Response('<Buckets/>',{status:200});};
 await assert.rejects(initializeProductionStorage({endpoint:'http://172.20.0.3:8333',...demo,request}));assert.equal(count,2);
});
test('production initialization is bound to the actual healthy service, networks, endpoint and durable volume',()=>{
 const facts={project:'courses-production',service:'s3',image:'chrislusf/seaweedfs:4.52@sha256:57877e32bb90073b37dc109b438ba66e84fd5ed9ced5f5c04f56444ef243ce59',state:'running',health:'healthy',networks:{'courses-production-ingress':{IPAddress:'172.20.0.2'},'courses-production_production_objects':{IPAddress:'172.21.0.2'}},mounts:[{Destination:'/data',Type:'volume',Name:'courses-production_production_s3_data',RW:true}]};
 assert.equal(verifyProductionStorageTarget(facts,'http://172.21.0.2:8333').containerIdentityChecked,true);
 for(const change of [f=>f.project='courses-staging',f=>f.image='seaweed:latest',f=>f.health='unhealthy',f=>f.networks.other={},f=>f.mounts[0].Name='staging_data']){
  const copy=structuredClone(facts);change(copy);assert.throws(()=>verifyProductionStorageTarget(copy,'http://172.21.0.2:8333'));
 }
 assert.throws(()=>verifyProductionStorageTarget(facts,'http://172.20.0.2:8333'),/ENDPOINT_IDENTITY_MISMATCH/);
});
