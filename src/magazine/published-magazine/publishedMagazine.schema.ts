import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as mongooseSchema } from 'mongoose';
import { Edition } from '../../edition/edition/edition.schema';
import { Page } from '../../page/page.schema';
import { Magazine } from '../magazine/magazine.schema';

export type PublishedMagazineDocument = HydratedDocument<PublishedMagazine>;

@Schema({ timestamps: true })
export class PublishedMagazine {
  @Prop({ type: mongooseSchema.Types.ObjectId, ref: 'Edition' })
  magazineId: Magazine;

  @Prop({ type: String, required: true })
  magazineName: String;

  @Prop()
  name: String;

  @Prop()
  noOfPages: Number;

  @Prop()
  processedPages: Number;

  @Prop()
  publishedDate: Date;

  @Prop()
  slug: String;

  @Prop({
    type: {
      userId: mongooseSchema.Types.ObjectId,
      userName: String,
    },
    ref: 'User',
  })
  updatedBy: {
    userId: String;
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
    userId: String;
    userName: String;
  };
}

export const PublishedMagazineSchema =
  SchemaFactory.createForClass(PublishedMagazine);
