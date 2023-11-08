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

  @Post()
  createMagzine(
    @Body() magazineDto: createMagazineDto,
    @GetCurrentUser() user: any,
  ) {
    return this.MagazineServive.createMagzine(magazineDto, user.sub);
  }

  @Post('/published')
  createPublishedMagazine(
    @Body() magazineDto: createPublishedMagazineDto,
    @GetCurrentUser() user: any,
  ) {
    return this.MagazineServive.createPublishedMagazine(magazineDto, user.sub);
  }

  @Put('/:id')
  updateMagazine(
    @Param('id') id: string,
    @Body() magazineDto: updateMagazineDto,
    @GetCurrentUser() user: any,
  ) {
    return this.MagazineServive.updateMagazine(id, magazineDto, user.sub);
  }

  @Put('/published/:id')
  updatePublishedMagazine(
    @Param('id') id: string,
    @Body() magazineDto: updatePublishedMagazineDto,
  ) {
    return this.MagazineServive.updatePublishedMagazine(id, magazineDto);
  }

  @Delete('/:id')
  deleteMagazine(@Param('id') id: string, @GetCurrentUser() user: any) {
    console.log('deleting magazine', id);
    return this.MagazineServive.deleteMagazine(id, user.sub);
  }

  @Delete('/published/:id')
  deletePublishedMagazine(@Param('id') id: string) {
    return this.MagazineServive.deletePublishedMagazine(id);
  }
}
