import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as mongooseSchema } from 'mongoose';

export type PublishedEditionDocument = HydratedDocument<PublishedEdition>;

@Schema({ timestamps: true })
export class PublishedEdition {
  @Prop({
    type: {
      id: mongooseSchema.Types.ObjectId,
      name: String,
      code: String,
    },
    ref: 'Edition',
  })
  edition: {
    id: mongooseSchema.Types.ObjectId;
    name: String;
    code: String;
  };

  @Prop({ type: String })
  editionCode: String;

  @Prop({ type: String })
  groupCode: String;

  @Prop({ type: String })
  editionName: String;

  @Prop({ type: mongooseSchema.Types.ObjectId, ref: 'EditionGroup' })
  groupId: mongooseSchema.Types.ObjectId;

  @Prop({ type: String })
  groupName: String;

  @Prop({ type: mongooseSchema.Types.ObjectId, ref: 'Edition' })
  parentId: mongooseSchema.Types.ObjectId;

  @Prop({ type: String })
  parentName: String;

  @Prop({ type: String, required: true })
  name: String;

  @Prop({ type: String, required: true })
  noOfPages: Number;

  @Prop({ type: Number, required: true })
  processedPages: Number;

  @Prop({ type: Date, required: true })
  publishedDate: Date;

  @Prop({ type: String })
  publishingTime: String;

  @Prop({ type: String, required: true })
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

export const PublishedEditionSchema =
  SchemaFactory.createForClass(PublishedEdition);
