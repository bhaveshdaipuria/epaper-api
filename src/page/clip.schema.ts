import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Schema as mongooseSchema } from 'mongoose';

export enum ClipType {
  CROPCLIP = 'CropClip',
  MARKEDCLIP = 'MarkedClip',
}
const coordinatesSchema = {
  x: String,
  y: String,
  width: String,
  height: String,
};

@Schema({ timestamps: true })
export class Clip {
  @Prop({ type: mongooseSchema.Types.ObjectId, ref: 'Page', required: true })
  pageId: mongooseSchema.Types.ObjectId;

  @Prop()
  path: string;

  @Prop()
  folderPath: string;

  @Prop({ required: true, enum: ClipType })
  type: string;

  @Prop({ required: true, default: false })
  isCrop: boolean;

  @Prop({ type: mongooseSchema.Types.ObjectId })
  userId: mongooseSchema.Types.ObjectId;

  @Prop({ type: String })
  guestId: string;

  @Prop({
    type: typeof coordinatesSchema,
    required: true,
  })
  coordinates: typeof coordinatesSchema;

  @Prop({
    type: [
      {
        source: String,
        link: String,
        coordinates: typeof coordinatesSchema,
      },
    ],
  })
  video: [
    { source: string; link: string; coordinates: typeof coordinatesSchema },
  ];

  @Prop({
    type: [
      {
        url: String,
        description: String,
        coordinates: typeof coordinatesSchema,
      },
    ],
  })
  link: Array<{
    url: string;
    description: string;
    coordinates: typeof coordinatesSchema;
  }>;

  @Prop({
    type: {
      path: Array<string>,
      altText: String,
      coordinates: typeof coordinatesSchema,
    },
  })
  images: {
    path: string[];
    altText: string;
    coordinates: typeof coordinatesSchema;
  };

  @Prop({ type: mongooseSchema.Types.ObjectId })
  createdBy: mongooseSchema.Types.ObjectId;
}

export const ClipSchema = SchemaFactory.createForClass(Clip);
