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

  @Prop()
  editionId: string;

  @Prop({type: String})
  editionGroupId: string;

  @Prop({type: String})
  editionCode: string;

  @Prop({type: String})
  editionName: string;

  @Prop({type: String})
  groupCode: string;

  @Prop({type: String})
  @Prop()
  groupName: string;

  @Prop()
  magazineId: string;

  @Prop({type: String})
  magazineName: string;

  @Prop({type: Date, required: true})
  publishedDate: Date;
}
export const ZipFileSchema = SchemaFactory.createForClass(ZipFile);
