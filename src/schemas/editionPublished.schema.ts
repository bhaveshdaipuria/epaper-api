import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument,Schema as mongooseSchema  } from 'mongoose';
import { Edition } from './edition.schema';
import { Page } from './page.schema';

export type PublishedEditionDocument = HydratedDocument<PublishedEdition>;

@Schema({timestamps: true})
export class PublishedEdition {

  @Prop({ type: mongooseSchema.Types.ObjectId, ref: 'Edition' })
  editionId : mongooseSchema.Types.ObjectId;

  @Prop({ type: mongooseSchema.Types.ObjectId, ref: 'EditionGroup' })
  groupId : mongooseSchema.Types.ObjectId;

  @Prop({type : String})
  editionName: String;

  @Prop({type : String, required:true})
  name: String;

  @Prop({type : String, required:true})
  noOfPages : Number;

  @Prop({type : Date, required:true})
  publishedDate : Date;

  @Prop({type : String, required:true})
  slug : String;

  @Prop({ type: mongooseSchema.Types.ObjectId, ref: 'User' })
  createdBy: mongooseSchema.Types.ObjectId;
}

export const PublishedEditionSchema = SchemaFactory.createForClass(PublishedEdition);