import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as mongooseSchema } from 'mongoose';

import { EditionGroup } from './editionGroup.schema';
import { Page } from './page.schema';

export type MagazineDocument = HydratedDocument<Magazine>;

@Schema({timestamps: true})
export class Magazine {
  @Prop({
    type: mongooseSchema.Types.ObjectId,
    required: true,
    ref: 'Edition',
  })
  editionId: mongooseSchema.Types.ObjectId;

  @Prop({ type: String })
  editionName: String;

  @Prop({ type: String, required: true })
  name: String;

  @Prop()
  code : string;

  @Prop({ type: Number, required: true })
  noOfPages: Number;

  @Prop()
  publicationDays: String[];

  @Prop()
  publishingTime : string;

  @Prop()
  discontinuedDate : string;

  @Prop()
  status : string;

  @Prop({ type: String, required: true })
  slug: String;

  @Prop({ type: mongooseSchema.Types.ObjectId, ref: 'User' })
  createdBy: mongooseSchema.Types.ObjectId;
}

export const MagazineSchema = SchemaFactory.createForClass(Magazine);
