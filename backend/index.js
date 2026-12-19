import 'dotenv/config';
import mongoose from 'mongoose';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { mongoRepository } from './models.js';
if(!process.env.MONGODB_URI){console.error('Set MONGODB_URI in .env or the hosting environment.');process.exit(1)}
try{
  await mongoose.connect(process.env.MONGODB_URI,{serverSelectionTimeoutMS:10000});
  const staticDir=fileURLToPath(new URL('../out/',import.meta.url));
  const app=createApp({repository:mongoRepository,corsOrigin:process.env.CORS_ORIGIN||'',staticDir:path.resolve(staticDir)});
  const port=Number(process.env.PORT||4000);
  const server=app.listen(port,()=>console.log('SIP application listening on port '+port));
  const shutdown=()=>server.close(async()=>{await mongoose.disconnect();process.exit(0);});
  process.on('SIGINT',shutdown);process.on('SIGTERM',shutdown);
}catch(error){console.error('MongoDB connection could not be established:',error.name);process.exit(1);}
