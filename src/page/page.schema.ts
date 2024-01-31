import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as mongooseSchema } from 'mongoose';

export type PageDocument = HydratedDocument<Page>;

@Schema({ timestamps: true })
export class Page {
  @Prop({
    required: true,
    enum: ['Edition', 'Magazine'],
  })
  parentType: String;

  @Prop({ type: Boolean })
  isParentPage: Boolean;

  @Prop({ type: String })
  name: String;

  @Prop({ isRequired: true })
  pageNumber: Number;

  @Prop({ type: mongooseSchema.Types.ObjectId, ref: 'PublishedEdition' })
  publishedEditionId: mongooseSchema.Types.ObjectId;

  @Prop({ type: mongooseSchema.Types.ObjectId, ref: 'Edition' })
  editionId: mongooseSchema.Types.ObjectId;


  @Prop({ type: String })
  editionCode: String;

  @Prop({ type: String })
  editionName: String;

  @Prop({ type: mongooseSchema.Types.ObjectId, ref: 'Magazine' })
  magazineId: mongooseSchema.Types.ObjectId;

  @Prop({ type: String })
  magazineName: String;

  @Prop({ type: mongooseSchema.Types.ObjectId, ref: 'PublishedMagazine' })
  publishedMagazineId: mongooseSchema.Types.ObjectId;

  @Prop({ type: mongooseSchema.Types.ObjectId, ref: 'EditionGroup' })
  groupId: String;

  @Prop({ type: String })
  groupCode: string;

  @Prop({ type: String })
  groupName: string;

  @Prop({
    type: {
      image: String,
      thumbnail: String,
      pdf: String,
    },
    required: true,
  })
  currentImage: {
    image: String;
    thumbnail: String;
    pdf: String;
  };

  @Prop()
  history: [
    {
      image: String;
      thumbnail: String;
      pdf: String;
    },
  ];
  @Prop()
  folderPath: String;

  @Prop({ type: String, default: 'unprocessed' })
  status: string;

  @Prop({ type: String, isRequired: true })
  category: String;

  @Prop({ type: Boolean, isRequired: true, default: false })
  isJacket: Boolean;

  @Prop({ type: Date, isRequired: true })
  publishedDate: Date;

  @Prop({type : Date, required: true})
  publishingTime : Date;
}

export const PageSchema = SchemaFactory.createForClass(Page);
