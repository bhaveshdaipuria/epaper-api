import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as mongooseSchema } from 'mongoose';

import { EditionGroup } from '../../edition/edition-group/editionGroup.schema';
import { Page } from '../../page/page.schema';

export type MagazineDocument = HydratedDocument<Magazine>;

@Schema({ timestamps: true })
export class Magazine {
  @Prop({ type: String, required: true, unique: true })
  name: String;

  @Prop()
  code: string;

  @Prop({ type: Number, required: true })
  noOfPages: Number;

  @Prop()
  publicationDays: String[];

  @Prop()
  publishingTime: string;

  @Prop()
  discontinuedDate: string;

  @Prop()
  status: string;

  @Prop({ type: String, required: true })
  slug: String;

  @Prop({ type: Number })
  rank: Number;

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

export const MagazineSchema = SchemaFactory.createForClass(Magazine);
