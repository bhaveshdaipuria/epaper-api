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
    const requiredRoles = this.reflector.getAllAndOverride(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    
    const req = context.switchToHttp().getRequest();
    
    console.log("user in request "+ JSON.stringify(req.user));

    const controllerClass = context.getClass();
    const httpMethod = req.method;
    const controllerName = controllerClass.name.replace(/Controller$/, '');
    console.log(`HTTP Method: ${httpMethod}, Controller: ${controllerName}`);




    if (!requiredRoles) {
      return true;
    }
    if(!req.user) return false;
    return requiredRoles.some((role) =>{
          return req.user.role.includes(role)
    });
  }
}
