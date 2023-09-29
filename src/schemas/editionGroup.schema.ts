import { Prop, Schema, SchemaFactory ,} from '@nestjs/mongoose';
import { HydratedDocument, Schema as mongooseSchema } from 'mongoose';
import { EditionSchema, Edition } from './edition.schema';

export type EditionGroupDocument = HydratedDocument<EditionGroup>;

@Schema({timestamps: true})
export class EditionGroup {

  @Prop({type: String, required : true})
  name : String;

  @Prop({type:String})
  code : String

  @Prop()
  publishingTime : String;

  @Prop()
  slug : String;
  
  @Prop({ type: mongooseSchema.Types.ObjectId, ref: 'User' })
  createdBy: mongooseSchema.Types.ObjectId;
}

export const EditionGroupSchema = SchemaFactory.createForClass(EditionGroup);