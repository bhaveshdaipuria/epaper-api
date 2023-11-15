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

  @Prop()
  editionId: string;

  @Prop()
  editionGroupId: string;

  @Prop()
  editionCode: string;

  @Prop()
  editionName: string;

  @Prop()
  groupCode: string;

  @Prop()
  groupName: string;

  @Prop()
  magazineId: string;

  @Prop()
  magazineName: string;

}
export const ZipFileSchema = SchemaFactory.createForClass(ZipFile);
