import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { rateLimit } from 'express-rate-limit';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { calculateSip,validateSip } from '../lib/sip.js';

export function createApp({ repository, corsOrigin='', staticDir=null }){
  const app=express();
  app.disable('x-powered-by');
  app.use(helmet({contentSecurityPolicy:{directives:{...helmet.contentSecurityPolicy.getDefaultDirectives(),'script-src':["'self'","'unsafe-inline'"],'style-src':["'self'","'unsafe-inline'"],'img-src':["'self'",'data:'],'connect-src':["'self'"]}}}));
  if(corsOrigin){app.use('/api',cors({origin:corsOrigin,methods:['GET','POST','DELETE'],allowedHeaders:['Content-Type','Authorization']}));}
  app.use('/api',express.json({limit:'8kb'}));
  app.use('/api',rateLimit({windowMs:60_000,limit:120,standardHeaders:'draft-8',legacyHeaders:false}));
  app.get('/api/health',(_req,res)=>res.json({status:'ok'}));
  app.post('/api/calculate',(req,res)=>{
    const errors=validateSip(req.body);
    if(Object.keys(errors).length)return res.status(400).json({error:'Invalid inputs',fields:errors});
    res.json(calculateSip(req.body));
  });
  app.use('/api/history',(req,res,next)=>{
    const token=req.get('authorization')?.match(/^Bearer ([a-f0-9-]{72})$/i)?.[1];
    if(!token)return res.status(401).json({error:'Guest session required'});
    req.sessionHash=createHash('sha256').update(token).digest('hex');
    res.set('Cache-Control','no-store');
    next();
  });
  app.get('/api/history',async(req,res)=>res.json(await repository.list(req.sessionHash)));
  app.post('/api/history',async(req,res)=>{
    const errors=validateSip(req.body);
    if(Object.keys(errors).length)return res.status(400).json({error:'Invalid inputs',fields:errors});
    const {amount,rate,years}=req.body;
    const input={amount,rate,years};
    res.status(201).json(await repository.save(req.sessionHash,input,calculateSip(input)));
  });
  app.delete('/api/history/:id',async(req,res)=>{
    if(!await repository.remove(req.sessionHash,req.params.id))return res.status(404).json({error:'Scenario not found'});
    res.sendStatus(204);
  });
  app.use('/api',(_req,res)=>res.status(404).json({error:'Endpoint not found'}));
  if(staticDir && existsSync(staticDir)){
    app.use(express.static(staticDir,{index:'index.html'}));
    app.get('/',(_req,res)=>res.sendFile(path.join(staticDir,'index.html')));
  }
  app.use((_req,res)=>res.status(404).send('Not found'));
  app.use((err,_req,res,_next)=>{
    if(err.type==='entity.parse.failed')return res.status(400).json({error:'Malformed JSON'});
    if(err.type==='entity.too.large')return res.status(413).json({error:'Request too large'});
    console.error('API error:',err.name);
    res.status(500).json({error:'Unable to complete request'});
  });
  return app;
}
