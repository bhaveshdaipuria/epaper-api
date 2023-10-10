import {
  Controller,
  Get,
  Post,
  Res,
  Req,
  Body,
  Put,
  Delete,
  HttpCode,
  HttpStatus,
  Param,
  Query,
} from '@nestjs/common';
import { EditionGroupService } from './edition-group.service';
import { Roles } from 'src/auth/common/decorators/roles.decorator';
import { GetCurrentUser, Public } from 'src/auth/common/decorators';
import { UserRole } from 'src/schemas/user.schema';
import {
  CreateEditionGroupDto,
  updateEditionGroupDto,
} from './edition-group.dto';

@Controller('edition-groups')
export class EditionGroupController {
  constructor(private readonly EditionGroupService: EditionGroupService) {}

  @Public()
  @Get()
  getEditionGroups(@Query() query: any) {
    return this.EditionGroupService.getEditionGroups(query);
  }

  @Public()
  // @HttpCode(HttpStatus.OK)
  @Get('/:id')
  getEditionGroupById(@Param('id') id: string) {
    return this.EditionGroupService.getEditionGroupById(id);
  }

  @Roles(UserRole.SUPERADMIN, UserRole.ADMIN, UserRole.USER)
  @HttpCode(HttpStatus.CREATED)
  @Post()
  createEditionGroup(
    @Body() CreateEditionGroupDto: any,
    @GetCurrentUser() user: any,
  ) {
    console.log(CreateEditionGroupDto);
    return this.EditionGroupService.createEditionGroup(
      CreateEditionGroupDto,
      user.sub,
    );
  }

  @Roles(UserRole.SUPERADMIN, UserRole.ADMIN, UserRole.USER)
  @HttpCode(HttpStatus.CREATED)
  @Put('/:id')
  updateEditionGroup(
    @Param('id') id: string,
    @Body() updateEditionGroupDto: updateEditionGroupDto,
  ) {
    return this.EditionGroupService.updateEditionGroup(
      id,
      updateEditionGroupDto,
    );
  }

  @Roles(UserRole.SUPERADMIN, UserRole.ADMIN, UserRole.USER)
  @HttpCode(HttpStatus.OK)
  @Delete('/:id')
  deleteEditionGroup(@Param('id') id: string) {
    this.EditionGroupService.deleteEditionGroup(id);
  }
}
