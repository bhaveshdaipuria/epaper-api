import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument,Schema as mongooseSchema  } from 'mongoose';
import { Edition } from './edition.schema';
import { Page } from './page.schema';
import { Magazine } from './magazine.schema';

export type MagazinePublishedDocument = HydratedDocument<MagazinePublished>;

@Schema({timestamps: true})
export class MagazinePublished {

  @Prop({ type: mongooseSchema.Types.ObjectId, ref: 'Edition' })
  magazineId : Magazine;

  @Prop({type:String, required:true})
  magazineName : String;

  @Prop()
  name: String;

  @Prop()
  noOfPages : Number;

  @Prop([{ type: mongooseSchema.Types.ObjectId, ref: 'Page' }])
  pages : [Page]

  @Prop({ type: mongooseSchema.Types.ObjectId, ref: 'Page' })
  thumbnail : Page;

  @Prop()
  publishedDate : Date;

  @Prop()
  slug : String;

  @Prop({ type: mongooseSchema.Types.ObjectId, ref: 'User' })
  createdBy: mongooseSchema.Types.ObjectId;
}

export const MagazinePublishedSchema = SchemaFactory.createForClass(MagazinePublished);