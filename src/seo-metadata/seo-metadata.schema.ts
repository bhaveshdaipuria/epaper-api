import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as mongooseSchema } from 'mongoose';
import { type } from 'os';

export type SeoMetadataDocument = HydratedDocument<SeoMetadata>;

@Schema({ timestamps: true })
export class SeoMetadata {
  @Prop({ required: true })
  name: String;

  @Prop()
  nameHindi: String;

  @Prop({
    type: {
      code: String,
      name: String,
    },
  })
  edition: {
    code: String;
    name: String;
  };

  @Prop()
  type: String;

  @Prop()
  slug: String;

  @Prop()
  fullSlug: String;

  @Prop()
  status: String;

  @Prop({
    type: {
      title: String,
      description: String,
      keywords: [String],
    },
  })
  meta: {
    title: string;
    description: string;
    keywords: string[];
  };

  @Prop({
    type: {
      title: String,
      keywords: [String],
      description: String,
      image: String,
      url: String,
    },
  })
  og: {
    title: String;
    keywords: [String];
    description: String;
    image: String;
    url: String;
  };

  @Prop()
  redirectTo: String;

  @Prop()
  redirectCode: String;

  @Prop()
  canonicalUrl: String;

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

export const SeoMetadataSchema = SchemaFactory.createForClass(SeoMetadata);
