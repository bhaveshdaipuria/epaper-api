import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '../decorators/roles.decorator';
import { UserService } from 'src/user/user.service';
import { User } from 'src/schemas/user.schema';

@Injectable()
export class RolesGuard implements CanActivate {
  
  constructor(
    private reflector: Reflector,
    private UserService: UserService,
    ) {}


    actionToMethod = {
      read: "GET",
      write: "POST",
      edit: "PUT",
      delete: "DELETE"
    };

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredRoles = this.reflector.getAllAndOverride(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredRoles) {
      return true;
    }

    
    
    const req = context.switchToHttp().getRequest();
    if(!req.user) return false;

    const user = await this.UserService.getUserbyId(req.user.sub);
    const userPermissions = user.permissions; 

    const controllerClass = context.getClass();
    const controllerName = controllerClass.name.replace(/Controller$/, '');
    const httpMethod = req.method;

    if(userPermissions){
    let ACCESS = false;

    for(let i=0; i<userPermissions.length; i++){
  
      if( userPermissions[i].module === controllerName ){


        userPermissions[i].actions.forEach(action =>{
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
  else{//OLD METHOD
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