import mongoose from 'mongoose';
const { Schema } = mongoose;
const userSchema = new Schema({
  sessionHash:{type:String,required:true,unique:true,immutable:true},
  lastSeenAt:{type:Date,default:Date.now},
}, {timestamps:true,versionKey:false});
const planSchema = new Schema({
  userId:{type:Schema.Types.ObjectId,ref:'GuestUser',required:true,index:true},
  input:{amount:{type:Number,required:true},rate:{type:Number,required:true},years:{type:Number,required:true}},
  result:{invested:{type:Number,required:true},returns:{type:Number,required:true},total:{type:Number,required:true}}
},{timestamps:true,versionKey:false});
planSchema.index({userId:1,createdAt:-1});
planSchema.index({userId:1,'input.amount':1,'input.rate':1,'input.years':1},{unique:true});
export const GuestUser = mongoose.model('GuestUser',userSchema);
export const SavedPlan = mongoose.model('SavedPlan',planSchema);
const publicPlan = plan=>({id:String(plan._id),input:plan.input,result:plan.result,createdAt:plan.createdAt});
export const mongoRepository = {
  async list(hash){
    const user=await GuestUser.findOne({sessionHash:hash});
    if(!user)return [];
    const rows=await SavedPlan.find({userId:user._id}).sort({createdAt:-1}).limit(30).lean();
    return rows.map(publicPlan);
  },
  async save(hash,input,result){
    const user=await GuestUser.findOneAndUpdate({sessionHash:hash},{$set:{lastSeenAt:new Date()}},{upsert:true,new:true,setDefaultsOnInsert:true});
    const row=await SavedPlan.findOneAndUpdate({userId:user._id,'input.amount':input.amount,'input.rate':input.rate,'input.years':input.years},{$setOnInsert:{userId:user._id,input,result}},{upsert:true,new:true,setDefaultsOnInsert:true});
    // Keep the latest 30 plans per anonymous user.
    const old=await SavedPlan.find({userId:user._id}).sort({createdAt:-1,_id:-1}).skip(30).select('_id').lean();
    if(old.length)await SavedPlan.deleteMany({userId:user._id,_id:{$in:old.map(x=>x._id)}});
    return publicPlan(row);
  },
  async remove(hash,id){
    if(!mongoose.isValidObjectId(id))return false;
    const user=await GuestUser.findOne({sessionHash:hash});
    if(!user)return false;
    return Boolean((await SavedPlan.deleteOne({userId:user._id,_id:id})).deletedCount);
  }
};
