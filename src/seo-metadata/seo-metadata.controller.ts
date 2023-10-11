import { Controller, Get, Post, Body, Param, Put, Delete } from '@nestjs/common';
import { SeoMetadataService } from './seo-metadata.service';
import { SeoMetadataDto } from './seo-metadata.dto';
import { UserRole } from 'src/schemas/user.schema';
import { Roles } from 'src/auth/common/decorators/roles.decorator';
import { GetCurrentUser, Public } from 'src/auth/common/decorators';

@Controller('seo-metadata')
export class SeoMetadataController {
  constructor(private readonly seoMetadataService: SeoMetadataService) {}

  @Roles(UserRole.USER, UserRole.SUPERADMIN, UserRole.ADMIN)
  @Post()
  async create(@Body() seoMetadataData: SeoMetadataDto, @GetCurrentUser() user : any) {
    return this.seoMetadataService.create(seoMetadataData, user.sub);
  }

  @Public()
  @Get()
  async findAll() {
    return this.seoMetadataService.findAll();
  }

  @Public()
  @Get(':id')
  async findOne(@Param('id') id: string) {
    return this.seoMetadataService.findOne(id);
  }

  @Roles(UserRole.USER, UserRole.SUPERADMIN, UserRole.ADMIN)
  @Put(':id')
  async update(@Param('id') id: string, @Body() seoMetadataData: SeoMetadataDto) {
    return this.seoMetadataService.update(id, seoMetadataData);
  }



  @Roles(UserRole.SUPERADMIN, UserRole.ADMIN)
  @Delete(':id')
  async remove(@Param('id') id: string) {
    return this.seoMetadataService.remove(id);
  }
}
