import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as mongooseSchema } from 'mongoose';

export type ZipFileDocument = HydratedDocument<ZipFile>;

@Schema({ timestamps: true })
export class ZipFile {
  @Prop({ required: true })
  name: string;

  @Prop({ required: true })
  path: string;

  @Prop({
    type: {
      userId: mongooseSchema.Types.ObjectId,
      userName: String,
    },
    ref: 'User',
    required: true,
  })
  createdBy: {
    userId: mongooseSchema.Types.ObjectId;
    userName: String;
  };

  @Prop({ required: true })
  status: string;

  @Prop({ required: true, default: Date.now })
  createdAt: Date;

  @Prop({ required: true, default: Date.now })
  updatedAt: Date;

  @Prop({ type: mongooseSchema.Types.ObjectId, ref: 'Edition' })
  editionId: mongooseSchema.Types.ObjectId;

  @Prop({ type: String })
  editionName: String;

  @Prop({ type: String })
  editionCode: String;

  @Prop({ type: mongooseSchema.Types.ObjectId, ref: 'EditionGroup' })
  editionGroupId: mongooseSchema.Types.ObjectId;

  @Prop({ type: String, required: true })
  groupName: String;

  @Prop({ type: String })
  groupCode: String;
}
export const ZipFileSchema = SchemaFactory.createForClass(ZipFile);
