import { Injectable, NestInterceptor, ExecutionContext, CallHandler, HttpException, HttpStatus, InternalServerErrorException, ConflictException, BadRequestException, NotFoundException, ForbiddenException } from '@nestjs/common';
import { Observable } from 'rxjs';
import { UserService } from 'src/auth/user.service';

@Injectable()
export class EditionPermissionInterceptor implements NestInterceptor {
  constructor(private readonly userService: UserService) {}

  async intercept(context: ExecutionContext, next: CallHandler): Promise<Observable<any>> {
    const request = context.switchToHttp().getRequest();
    const userId = request.user.sub;

    try {
      const user = await this.userService.getUserbyId(userId);

      if(user && user.role ==='SUPERADMIN'){
        return next.handle();
      }

      if (!user || !user.editionPermissions) {
        // Case where the user or editionPermissions is not found
        throw new HttpException('Permission denied: User or permissions not found', HttpStatus.FORBIDDEN);
      }


      const hasPermission = user.editionPermissions.some(
        (permission) => {
          return permission.editionId === request.body.editionId
        }
      );

      if (!hasPermission) {
        // Case where permission is denied
        throw new ForbiddenException('Permission denied: No access to this edition');
      }

      // If everything is fine, continue with the request
      return next.handle();
    } catch (error) {
      // Handle errors from the service or database query
      if (
        error instanceof ConflictException ||
        error instanceof BadRequestException ||
        error instanceof NotFoundException ||
        error instanceof ForbiddenException 

      ) {
        throw error;
      }
      console.error(error);
      throw new InternalServerErrorException(
        `${error.message}`,
      );
    }
  }
}
