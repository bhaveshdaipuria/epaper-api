import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as mongooseSchema } from 'mongoose';

export type EditionGroupDocument = HydratedDocument<EditionGroup>;

@Schema({ timestamps: true })
export class EditionGroup {
  @Prop({ type: String, required: true })
  name: String;

  @Prop({ type: String })
  code: String;

  @Prop()
  publishingTime: String;

  @Prop()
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

export const EditionGroupSchema = SchemaFactory.createForClass(EditionGroup);
