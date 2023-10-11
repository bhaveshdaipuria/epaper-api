import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import mongoose, { HydratedDocument, mongo, Schema as mongooseSchema } from 'mongoose';
import { ActionType, ModuleType } from './role.schema';

// export type UserDocument = User & Document;
export type UserDocument = HydratedDocument<User>;

export enum UserRole {
  ADMIN = 'ADMIN',
  SUPERADMIN = 'SUPERADMIN',
  USER = 'USER',
}

@Schema({ timestamps: true })
export class User {

  @Prop({type: String})
  name : string;

  @Prop({type:String, required:true})
  email: string;

  @Prop({type:String, required:true})
  password: string;

  @Prop({ required: true, enum: UserRole, default: UserRole.USER })
  role: string;

  @Prop([{
    module: {
      type: String,
      enum: Object.values(ModuleType),
    },
    actions: [{
      type: String,
      enum: Object.values(ActionType),
    }],
  }])
  permissions: { module: ModuleType; actions: ActionType[] }[];

  @Prop({type: mongooseSchema.Types.ObjectId})
  managerId : mongooseSchema.Types.ObjectId

  @Prop({type: String ,default:null})
  refreshToken : string;

  @Prop({type : mongooseSchema.Types.ObjectId, ref:'Role'})
  editionId : mongooseSchema.Types.ObjectId;

  @Prop({type : String, default:'active'})
  status : String

  @Prop({ type: mongooseSchema.Types.ObjectId, ref: 'User' })
  createdBy: mongooseSchema.Types.ObjectId;
}

export const UserSchema = SchemaFactory.createForClass(User);