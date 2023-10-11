import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserRole } from 'src/schemas/user.schema';
import { ROLES_KEY } from '../decorators/roles.decorator';

@Injectable()
export class RolesGuard implements CanActivate {
  
  constructor(
    private reflector: Reflector
    ) {}


    actionToMethod = {
      read: "GET",
      write: "POST",
      edit: "PUT",
      delete: "DELETE"
    };

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredRoles) {
      return true;
    }

    
    
    const req = context.switchToHttp().getRequest();
    if(!req.user) return false;
    
    
    

    const controllerClass = context.getClass();
    const httpMethod = req.method;
    const controllerName = controllerClass.name.replace(/Controller$/, '');
    

    if(req.user.permissions){
    let ACCESS = false;
    const permissions = req.user.permissions
    for(let i=0; i<req.user.permissions.length; i++){
  
      if( permissions[i].module === controllerName ){


      permissions[i].actions.forEach(action =>{
        if(action === 'write' && httpMethod ==='POST') ACCESS = true;
        if(action === 'read' && httpMethod ==='GET') ACCESS = true;
        if(action === 'edit' && httpMethod ==='PUT') ACCESS = true;
        if(action === 'delete' && httpMethod ==='DELETE') ACCESS = true;
      })
      }

    }

    if(ACCESS) return true;
    else return false;
  }
  else{
 return requiredRoles.some((role) =>{
          return req.user.role.includes(role)
    });
  }

   
  }
}

// "permissions" : [
//   {
//     "module": "Edition",
//     "actions": ["read"]
//   },
//   {
//     "module": "EditionGroup",
//     "actions": ["read", "write"]
//   }
// ]