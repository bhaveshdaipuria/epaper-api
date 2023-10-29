import { Schema, SchemaFactory, Prop } from '@nestjs/mongoose';
import mongoose, {
  HydratedDocument,
  mongo,
  Schema as mongooseSchema,
} from 'mongoose';

export type RoleDocument = HydratedDocument<Role>;

export enum ActionType {
  READ = 'read',
  WRITE = 'write',
  DELETE = 'delete',
  EDIT = 'edit',
}
export enum ModuleType {
  EDITION = 'Edition',
  PUBLISHEDEDITION = 'PublishedEdition',
  EDITIONGROUP = 'EditionGroup',
  PAGE = 'Page',
  MAGAZINE = 'Magazine',
  PUBLISHEDMAGAZINE = 'PublishedMagazine',
  USER = 'User',
  AUTH = 'Auth',
  SEO = 'SeoMetadata',
}

@Schema({ timestamps: true })
export class Role {
  @Prop({ type: String, required: true, unique: true })
  name: string;

  @Prop([
    {
      module: {
        type: String,
        enum: Object.values(ModuleType),
      },
      actions: [
        {
          type: String,
          enum: Object.values(ActionType),
        },
      ],
    },
  ])
  permissions: { module: ModuleType; actions: ActionType[] }[];
}

export const RoleSchema = SchemaFactory.createForClass(Role);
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
