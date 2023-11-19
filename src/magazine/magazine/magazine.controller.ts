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
  @Get('/:id')
  getMagazineById(@Param('id') id: string) {
    return this.MagazineServive.getMagazineById(id);
  }

  @Post()
  createMagzine(
    @Body() magazineDto: createMagazineDto,
    @GetCurrentUser() user: any,
  ) {
    return this.MagazineServive.createMagzine(magazineDto, user.sub);
  }

  @Put('/:id')
  updateMagazine(
    @Param('id') id: string,
    @Body() magazineDto: updateMagazineDto,
    @GetCurrentUser() user: any,
  ) {
    return this.MagazineServive.updateMagazine(id, magazineDto, user.sub);
  }

  @Delete('/:id')
  deleteMagazine(@Param('id') id: string, @GetCurrentUser() user: any) {
    console.log('deleting magazine', id);
    return this.MagazineServive.deleteMagazine(id, user.sub);
  }
}
