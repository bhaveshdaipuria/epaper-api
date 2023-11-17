import { Module } from '@nestjs/common';
import { AuthService } from './auth.service';
import { MongooseModule } from '@nestjs/mongoose';
import { UserSchema } from 'src/auth/user.schema';
import { AtStrategy, RtStrategy } from './strategy';
import { JwtModule } from '@nestjs/jwt';
import { RoleSchema } from 'src/auth/role/role.schema';
import { RoleService } from './role/role.service';
import { UserController } from './user.controller';
import { UserService } from './user.service';
import { AuditTrailModule } from 'src/audit-trail/audit-trail.module';
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: 'Role', schema: RoleSchema },
      { name: 'User', schema: UserSchema },
    ]),
    JwtModule.register({}),
    AuditTrailModule,
  ],
  controllers: [UserController],
  providers: [AuthService, UserService, RoleService, AtStrategy, RtStrategy],
  exports: [UserService],
})
export class UserModule {}
