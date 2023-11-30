import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import mongoose, {
  HydratedDocument,
  mongo,
  Schema as mongooseSchema,
} from 'mongoose';
import { ActionType, ModuleType } from './role/role.schema';
import { EditionPermission } from './types/edition-permission.interface';

// export type UserDocument = User & Document;
export type UserDocument = HydratedDocument<User>;

@Schema({ timestamps: true })
export class User {
  @Prop({ type: String })
  name: string;

  @Prop({ type: String, required: true })
  email: string;

  @Prop({ type: String, required: true })
  password: string;

  @Prop({ required: true, type: String })
  role: string;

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

  @Prop([{
    editionId: mongoose.Schema.Types.ObjectId,
    editionName: String,
    editionCode: String,
    groupName: String,
    groupCode: String,
    // Add other properties as needed
  }])
  editionPermissions: EditionPermission[];

  @Prop({ type: mongooseSchema.Types.ObjectId })
  managerId: mongooseSchema.Types.ObjectId;

  @Prop({ type: String, default: null })
  refreshToken: string;

  @Prop({ type: mongooseSchema.Types.ObjectId, ref: 'Edition' })
  editionId: mongooseSchema.Types.ObjectId;

  @Prop({ type: String, default: 'active' })
  status: String;

  @Prop({
    type: {
      userId: mongooseSchema.Types.ObjectId,
      userName: String,
    },
    ref: 'User',
  })
  updatedBy: {
    userId: mongooseSchema.Types.ObjectId;
    userName: String;
  };

  @Prop({
    type: {
      userId: mongooseSchema.Types.ObjectId,
      userName: String,
    },
    ref: 'User',
  })
  createdBy: {
    userId: mongooseSchema.Types.ObjectId;
    userName: String;
  };
}

export const UserSchema = SchemaFactory.createForClass(User);
