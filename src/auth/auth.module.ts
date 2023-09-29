import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { MongooseModule } from '@nestjs/mongoose';
import { UserSchema } from 'src/schemas/user.schema';
import { UserModule } from 'src/user/user.module';
import { AtStrategy, RtStrategy } from './strategy';
import { JwtModule } from '@nestjs/jwt';
import { RoleSchema } from 'src/schemas/role.schema';
import { RoleService } from './role.service';
@Module({
  imports:[
    MongooseModule.forFeature([
      {name : 'Role', schema : RoleSchema}
    ]),
    UserModule,
    JwtModule.register({})
],
  controllers: [AuthController],
  providers: [AuthService,RoleService, AtStrategy, RtStrategy]
})
export class AuthModule {}
