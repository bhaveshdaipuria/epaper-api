import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as mongooseSchema } from 'mongoose';
import { constants } from '../../utils/constants';
export type EditionDocument = HydratedDocument<Edition>;

@Schema({ timestamps: true })
export class Edition {
  @Prop({
    type: mongooseSchema.Types.ObjectId,
    ref: 'EditionGroup',
    required: true,
  })
  groupId: mongooseSchema.Types.ObjectId;

  @Prop({ type: String, required: true })
  groupName: String;

  @Prop({ type: String, required: true, unique: true })
  groupCode: String;

  @Prop({ required: true })
  name: String;

  @Prop({ required: true, unique: true })
  code: string;

  @Prop({ type: String, ref: 'Edition' })
  parentId: String;

  @Prop({ type: String })
  parentName: String;

  @Prop({ type: String })
  parentCode: String;

  @Prop()
  noOfPages: Number;

  @Prop()
  publishingTime: string;

  @Prop()
  discontinuedDate: string;

  @Prop({ default: constants.STATUS_ACTIVE })
  status: string;

  @Prop({ required: true, unique: true })
  slug: String;

  @Prop()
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

export const EditionSchema = SchemaFactory.createForClass(Edition);
