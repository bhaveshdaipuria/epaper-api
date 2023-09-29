import { Module } from '@nestjs/common';
import { UserService } from './user.service';
import { UserController } from './user.controller';
import { MongooseModule } from '@nestjs/mongoose';
import { UserSchema } from 'src/schemas/user.schema';
import { EditionModule } from 'src/edition/edition.module';

@Module({
  imports:[
    MongooseModule.forFeature([
      {name : 'User', schema : UserSchema}
    ]),
    EditionModule
],
  controllers:[UserController],
  providers: [UserService],
  exports:[UserService]
})
export class UserModule {}
