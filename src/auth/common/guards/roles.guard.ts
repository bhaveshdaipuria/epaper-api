import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserRole } from 'src/schemas/user.schema';
import { ROLES_KEY } from '../decorators/roles.decorator';

@Injectable()
export class RolesGuard implements CanActivate {
  
  constructor(
    private reflector: Reflector
    ) {}

  canActivate(context: ExecutionContext): boolean {
    console.log("hello?1")
    const requiredRoles = this.reflector.getAllAndOverride(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    console.log("hello?2", requiredRoles)
 
    if (!requiredRoles) {
      return true;
    }
   
    const req = context.switchToHttp().getRequest();
    console.log("user : " + JSON.stringify( req.user))
    
    if(!req.user) return false;
    return requiredRoles.some((role) =>{
      console.log(role, req.user.role)
    
      return req.user.role.includes(role)
    });
  }
}
