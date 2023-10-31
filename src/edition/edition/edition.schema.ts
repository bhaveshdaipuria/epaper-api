import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as mongooseSchema } from 'mongoose';

export type EditionDocument = HydratedDocument<Edition>;

@Schema({ timestamps: true })
export class Edition {
  // @Prop({
  //   type: mongooseSchema.Types.ObjectId,
  //   ref: 'EditionGroup',
  //   required: true,
  // })
  // groupId: mongooseSchema.Types.ObjectId;

  // @Prop({ type: String, required: true, unique: true })
  // groupCode: String;

  // @Prop({ type: String })
  // groupName: String;

  @Prop({
    type: {
      id: mongooseSchema.Types.ObjectId,
      code: String,
      name: String,
    },
    ref: 'EditionGroup',
    required: true,
  })
  group: {
    id: mongooseSchema.Types.ObjectId;
    code: String;
    name: String;
  };

  @Prop({ required: true })
  name: String;

  @Prop({ required: true, unique: true })
  code: string;

  @Prop({ type: String, ref: 'Edition' })
  parentId: String;

  @Prop()
  parentName: String;

  @Prop()
  noOfPages: Number;

  @Prop()
  publishingTime: string;

  @Prop()
  discontinuedDate: string;

  @Prop({ default: 'active' })
  status: string;

  @Prop({ required: true })
  slug: String;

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
}

export const EditionSchema = SchemaFactory.createForClass(Edition);
