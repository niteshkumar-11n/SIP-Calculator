import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createApp} from '../server/app.js';
import {randomUUID} from 'node:crypto';

test('API validates, computes server-side and isolates guest history',async()=>{
  const plans=new Map();
  const repository={
    list:async hash=>plans.get(hash)||[],
    save:async(hash,input,result)=>{
      const item={id:randomUUID(),input,result,createdAt:new Date().toISOString()};
      plans.set(hash,[item,...(plans.get(hash)||[])]);return item;
    },
    remove:async(hash,id)=>{
      const current=plans.get(hash)||[];
      const next=current.filter(x=>x.id!==id);plans.set(hash,next);return next.length!==current.length;
    }
  };
  const server=createApp({repository}).listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));
  const base='http://127.0.0.1:'+server.address().port+'/api';
  const makeToken=()=>randomUUID()+randomUUID();
  const one=makeToken(),two=makeToken();
  const opts=(method,token,data)=>({method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(data?{body:JSON.stringify(data)}:{})});
  try{
    assert.equal((await fetch(base+'/history')).status,401);
    assert.equal((await fetch(base+'/calculate',opts('POST',null,{amount:-1,rate:12,years:10}))).status,400);
    const values={amount:5000,rate:12,years:10,result:{total:1}};
    const calc=await(await fetch(base+'/calculate',opts('POST',null,values))).json();
    assert.equal(calc.total,1161695);
    const response=await fetch(base+'/history',opts('POST',one,values));
    assert.equal(response.status,201);
    const item=await response.json();assert.equal(item.result.total,1161695);
    assert.equal((await(await fetch(base+'/history',opts('GET',two))).json()).length,0);
    assert.equal((await fetch(base+'/history/'+item.id,opts('DELETE',two))).status,404);
    assert.equal((await(await fetch(base+'/history',opts('GET',one))).json()).length,1);
    assert.equal((await fetch(base+'/history/'+item.id,opts('DELETE',one))).status,204);
    assert.deepEqual(await(await fetch(base+'/history',opts('GET',one))).json(),[]);
  }finally{await new Promise(resolve=>server.close(resolve));}
});
