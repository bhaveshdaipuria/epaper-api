import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as mongooseSchema } from 'mongoose';
import { UrlData } from '../dto/types';

export type VersionHistoryDocument = HydratedDocument<VersionHistory>;

@Schema({ timestamps: true })
export class VersionHistory {

  @Prop({ type: String, required: true })
  version: String;

  @Prop({ type: String })
  min_version: String;

  @Prop({ type: Object, required: true })
  changes: any;

  @Prop({ required: true })
  build: Number;
  
  @Prop({ required: true })
  is_hard: Boolean;

  @Prop({type: Object})
  url_data: UrlData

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

}

export const VersionHistorySchema = SchemaFactory.createForClass(VersionHistory);
