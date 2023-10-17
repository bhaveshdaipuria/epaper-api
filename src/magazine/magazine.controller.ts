import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Param,
  Body,
  Query,
} from '@nestjs/common';
import { MagazineService } from './magazine.service';
import {
  createMagazineDto,
  createPublishedMagazineDto,
  updateMagazineDto,
  updatePublishedMagazineDto,
} from './magazine.dto';
import { GetCurrentUser, Public } from 'src/auth/common/decorators';
import { UserRole } from 'src/schemas/user.schema';
import { Roles } from 'src/auth/common/decorators/roles.decorator';

@Controller('magazines')
export class MagazineController {
  constructor(private readonly MagazineServive: MagazineService) {}

/************************************GET REQUESTS*************************************************/
  @Public()
  @Get()
  getMagazines(@Query() query: any) {
    return this.MagazineServive.getMagazines(query);
  }

  @Public()
  @Get('/published')
  getPublishedMagazine(@Query() query: any) {
    return this.MagazineServive.getPublishedMagazine(query);
  }

  @Public()
  @Get('/:id')
  getMagazineById(@Param('id') id: string) {
    return this.MagazineServive.getMagazineById(id);
  }

  @Public()
  @Get('/published/:id')
  getPublishedMagazineById(@Param('id') id: string) {
    return this.MagazineServive.getPublishedMagazineById(id);
  }

/************************************POST REQUESTS*************************************************/


  @Roles(UserRole.USER, UserRole.SUPERADMIN, UserRole.ADMIN)
  @Post()
  createMagzine(
    @Body() magazineDto: createMagazineDto,
    @GetCurrentUser() user : any
  ) {
    return this.MagazineServive.createMagzine(magazineDto, user.sub);
  }

  @Roles(UserRole.USER, UserRole.SUPERADMIN, UserRole.ADMIN)
  @Post('/published')
  createPublishedMagazine(
    @Body() magazineDto: createPublishedMagazineDto,
    @GetCurrentUser() user : any
  ) {
    return this.MagazineServive.createPublishedMagazine(magazineDto, user.sub);
  }

/************************************UPDATE REQUESTS*************************************************/

  @Roles(UserRole.USER, UserRole.SUPERADMIN, UserRole.ADMIN)
  @Put('/:id')
  updateMagazine(
    @Param('id') id: string,
    @Body() magazineDto: updateMagazineDto,
  ) {
    return this.MagazineServive.updateMagazine(id, magazineDto);
  }

  @Roles(UserRole.USER, UserRole.SUPERADMIN, UserRole.ADMIN)
  @Put('/published/:id')
  updatePublishedMagazine(
    @Param('id') id: string,
    @Body() magazineDto: updatePublishedMagazineDto,
  ) {
    return this.MagazineServive.updatePublishedMagazine(id, magazineDto);
  }

  @Roles( UserRole.SUPERADMIN, UserRole.ADMIN)
  @Delete('/:id')
  deleteMagazine(@Param('id') id: string) {
    console.log("deleting magazine", id);
    return this.MagazineServive.deleteMagazine(id);
  }

  @Roles(UserRole.SUPERADMIN, UserRole.ADMIN)
  @Delete('/published/:id')
  deletePublishedMagazine(@Param('id') id: string) {
    return this.MagazineServive.deletePublishedMagazine(id);
  }
}
