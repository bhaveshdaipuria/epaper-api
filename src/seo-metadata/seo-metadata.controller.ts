import { Controller, Get, Post, Body, Param, Put, Delete } from '@nestjs/common';
import { SeoMetadataService } from './seo-metadata.service';
import { SeoMetadataDto } from './seo-metadata.dto';

@Controller('seo-metadata')
export class SeoMetadataController {
  constructor(private readonly seoMetadataService: SeoMetadataService) {}

  @Post()
  async create(@Body() seoMetadataData: SeoMetadataDto) {
    return this.seoMetadataService.create(seoMetadataData);
  }

  @Get()
  async findAll() {
    return this.seoMetadataService.findAll();
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    return this.seoMetadataService.findOne(id);
  }

  @Put(':id')
  async update(@Param('id') id: string, @Body() seoMetadataData: SeoMetadataDto) {
    return this.seoMetadataService.update(id, seoMetadataData);
  }

  @Delete(':id')
  async remove(@Param('id') id: string) {
    return this.seoMetadataService.remove(id);
  }
}
