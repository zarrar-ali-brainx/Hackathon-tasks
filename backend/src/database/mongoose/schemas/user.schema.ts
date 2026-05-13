import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type UserDocument = HydratedDocument<UserMongo>;

@Schema({ collection: 'users_mongo', timestamps: { createdAt: true, updatedAt: false } })
export class UserMongo {
  @Prop({ required: true })
  name: string;

  @Prop({ required: true, unique: true })
  email: string;
}

export const UserMongoSchema = SchemaFactory.createForClass(UserMongo);
