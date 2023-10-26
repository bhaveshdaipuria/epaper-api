import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Schema as mongooseSchema, Types } from 'mongoose';

enum ObjectTypeEnum {
  Edition = 'Edition',
  EditionGroup = 'EditionGroup',
  PublishedEdition = 'PublishedEdition',
  SeoMetaData = 'SeoMetaData',
  Magazine = 'Magazine',
  Group = 'Group',
  Page = 'Page',
  User = 'User',
}

enum Actions {
  Create = 'Create',
  Update = 'Update',
  Delete = 'Delete',
}

export type AuditTrailDocument = AuditTrail & Document;

@Schema({ timestamps: true })
export class AuditTrail {
  @Prop({ enum: Actions })
  action: Actions;

  @Prop({ enum: ObjectTypeEnum })
  objectType: ObjectTypeEnum;

  @Prop([{ fieldName: String, oldValue: String, newValue: String }])
  changes: { fieldName: string; oldValue: string; newValue: string }[];

  @Prop({
    type: {
      isSystem: Boolean,
      userId: mongooseSchema.Types.ObjectId,
    },
  })
  updatedBy: {
    isSystem: boolean;
    userId: mongooseSchema.Types.ObjectId;
  };

  @Prop({
    type: {
      isSystem: Boolean,
      userId: mongooseSchema.Types.ObjectId,
    },
  })
  createdBy: {
    isSystem: boolean;
    userId: mongooseSchema.Types.ObjectId;
  };
}

export const AuditTrailSchema = SchemaFactory.createForClass(AuditTrail);
