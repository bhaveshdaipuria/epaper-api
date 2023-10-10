import { Schema, SchemaFactory,Prop} from "@nestjs/mongoose";
import mongoose, { HydratedDocument, mongo, Schema as mongooseSchema } from 'mongoose';


export type RoleDocument =  HydratedDocument<Role>

enum PermissionType {
    READ = 'read',
    WRITE = 'write',
    DELETE = 'delete',
  }

@Schema({timestamps: true})
export class Role {
    @Prop({type : String, required: true, unique: true})
    name : string;

    @Prop({
        type: [{ type: String, enum: Object.values(PermissionType) }],
        default: [PermissionType.READ],
      })
      permissions: string[];


    @Prop({ type: mongooseSchema.Types.ObjectId, ref: 'User' })
    createdBy: mongooseSchema.Types.ObjectId;
    
}

export const RoleSchema = SchemaFactory.createForClass(Role)
/*


1. Super Admin - create users, create admin, read, create, delete : all editions

2. Admin - read, create, delete : all editions

3. User - read, create, delete : specific editions

Role Schema 
- name : superAdmin/admin/user
- permissions : permisssion[]


Permission Schema
- name :            create user, create admin, read, create, delete
- editonAccess :    editionId[]


*/
