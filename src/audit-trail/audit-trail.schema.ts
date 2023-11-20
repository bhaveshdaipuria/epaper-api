import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Schema as mongooseSchema, Types } from 'mongoose';

enum CollectionEnum {
  Edition = 'Edition',
  EditionGroup = 'EditionGroup',
  PublishedEdition = 'PublishedEdition',
  SeoMetaData = 'SeoMetaData',
  Magazine = 'Magazine',
  PublishedMagazine = 'PublishedMagazine',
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

  @Prop({ enum: CollectionEnum })
  collectionName: CollectionEnum;

  @Prop({ type: String })
  objectId: string;

  @Prop([{ fieldName: String, oldValue: String, newValue: String }])
  changes: { fieldName: string; oldValue: string; newValue: string }[];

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

export const AuditTrailSchema = SchemaFactory.createForClass(AuditTrail);
