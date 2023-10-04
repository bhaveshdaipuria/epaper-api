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
import { GetCurrentUser } from 'src/auth/common/decorators';

@Controller('magazines')
export class MagazineController {
  constructor(private readonly MagazineServive: MagazineService) {}

  @Get()
  getMagazines(@Query() query: any) {
    return this.MagazineServive.getMagazines(query);
  }

  @Get('/published')
  getPublishedMagazine(@Query() query: any) {
    return this.MagazineServive.getPublishedMagazine(query);
  }

  @Get('/:id')
  getMagazineById(@Param('id') id: string) {
    return this.MagazineServive.getMagazineById(id);
  }

  @Get('/published/:id')
  getPublishedMagazineById(@Param('id') id: string) {
    return this.MagazineServive.getPublishedMagazineById(id);
  }

  @Post()
  createMagzine(@Body() magazineDto: createMagazineDto, @GetCurrentUser() user : any) {
    return this.MagazineServive.createMagzine(magazineDto, user.sub);
  }

  @Post('/published')
  createPublishedMagazine(@Body() magazineDto: createPublishedMagazineDto) {
    return this.MagazineServive.createPublishedMagazine(magazineDto);
  }

  @Put('/:id')
  updateMagazine(
    @Param('id') id: string,
    @Body() magazineDto: updateMagazineDto,
  ) {
    return this.MagazineServive.updateMagazine(id, magazineDto);
  }

  @Put('/published/:id')
  updatePublishedMagazine(
    @Param('id') id: string,
    @Body() magazineDto: updatePublishedMagazineDto,
  ) {
    return this.MagazineServive.updatePublishedMagazine(id, magazineDto);
  }

  @Delete('/:id')
  deleteMagazine(@Param('id') id: string) {
    console.log("deleting magazine", id);
    return this.MagazineServive.deleteMagazine(id);
  }

  @Delete('/published/:id')
  deletePublishedMagazine(@Param('id') id: string) {
    return this.MagazineServive.deletePublishedMagazine(id);
  }
}
