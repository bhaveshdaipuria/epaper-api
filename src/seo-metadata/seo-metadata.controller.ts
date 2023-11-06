import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Put,
  Delete,
  Query,
} from '@nestjs/common';
import { SeoMetadataService } from './seo-metadata.service';
import { SeoMetadataDto } from './seo-metadata.dto';
import { Roles } from 'src/auth/common/decorators/roles.decorator';
import { GetCurrentUser, Public } from 'src/auth/common/decorators';

@Controller('seo-metadata')
export class SeoMetadataController {
  constructor(private readonly seoMetadataService: SeoMetadataService) {}

  @Roles()
  @Post()
  async create(
    @Body() seoMetadataData: SeoMetadataDto,
    @GetCurrentUser() user: any,
  ) {
    return this.seoMetadataService.create(seoMetadataData, user.sub);
  }

  @Public()
  @Get()
  async findAll(@Query() query: string) {
    return this.seoMetadataService.findAll(query);
  }

  @Public()
  @Get(':id')
  async findOne(@Param('id') id: string) {
    return this.seoMetadataService.findOne(id);
  }

  @Roles()
  @Put(':id')
  async update(
    @Param('id') id: string,
    @Body() seoMetadataData: SeoMetadataDto,
    @GetCurrentUser() user: any,
  ) {
    return this.seoMetadataService.update(id, seoMetadataData, user.sub);
  }

  @Roles()
  @Delete(':id')
  async remove(@Param('id') id: string, @GetCurrentUser() user: any) {
    return this.seoMetadataService.remove(id, user.sub);
  }
}
