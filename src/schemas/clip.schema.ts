import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, HydratedDocument, Schema as mongooseSchema } from 'mongoose';

export type EditionGroupDocument = HydratedDocument<Clip>;

@Schema({ timestamps: true })
export class Clip {

  @Prop({ type: mongooseSchema.Types.ObjectId, ref: 'Page', required: true })
  pageId: mongooseSchema.Types.ObjectId;

  @Prop()
  path : String;

  @Prop({
    type: {
      x: String,
      y: String,
      width: String, 
      height: String,
    },
    required: true,
  })
  coordinates: {
    x: String;
    y: String;
    width: String;
    height: String;
  }; 

  @Prop({
    type: String,
    enum: ['youtube', 'link', 'image_gallery'],
    required: true,
  })
  contentType: string;

  video :[{
    source : string; //dailymotion , youtube 
    link : string,
    coordinates :{
      x : string,
      y : string;
    }
  }]

  link :[{
    url : string;
    description: string,
  coordinates :{
    x : string,
    y : string;
  }
}]

  @Prop()
  images: [
    path : string,
    altText : string,
    coordinates :{
      x : string,
      y : string;
    }
  ]

  @Prop({type: mongooseSchema.Types.ObjectId})
  createdBy: mongooseSchema.Types.ObjectId;;
}

export const ClipSchema = SchemaFactory.createForClass(Clip);
