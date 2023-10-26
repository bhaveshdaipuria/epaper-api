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

  @Roles()
  @HttpCode(HttpStatus.CREATED)
  @Post()
  createEditionGroup(
    @Body() CreateEditionGroupDto: any,
    @GetCurrentUser() user: any,
  ) {
    return this.EditionGroupService.createEditionGroup(
      CreateEditionGroupDto,
      user.sub,
    );
  }

  @Roles()
  @HttpCode(HttpStatus.CREATED)
  @Put('/:id')
  updateEditionGroup(
    @Param('id') id: string,
    @Body() updateEditionGroupDto: updateEditionGroupDto,
    @GetCurrentUser() user: any,
  ) {
    return this.EditionGroupService.updateEditionGroup(
      id,
      updateEditionGroupDto,
      user.sub,
    );
  }

  @Roles()
  @HttpCode(HttpStatus.OK)
  @Delete('/:id')
  deleteEditionGroup(@Param('id') id: string, @GetCurrentUser() user: any) {
    this.EditionGroupService.deleteEditionGroup(id, user.sub);
  }
}
