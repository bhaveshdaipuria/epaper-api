import { Controller, Get, Post, Body, Put, Param, Delete, HttpCode, Query } from '@nestjs/common';
import { VersionHistoryService } from './version-history.service';
import { CreateVersionHistoryDto } from './dto/create-version-history.dto';
import { UpdateVersionHistoryDto } from './dto/update-version-history.dto';
import { GetCurrentUser, Public } from 'src/auth/common/decorators';

@Controller('version-history')
export class VersionHistoryController {
  constructor(private readonly versionHistoryService: VersionHistoryService) {}

  @Post()
  async create(@Body() createVersionHistoryDto: CreateVersionHistoryDto, @GetCurrentUser() currentUser : any) {
    try {
      const result = await this.versionHistoryService.create(createVersionHistoryDto,currentUser);
      return { data: result.data, message: result.message, status: 201 }; 
    } catch (error) {
      return { error: error.message, status: 400 }; 
    }
  }

  @Public()
  @Get()
  async findAll(@Query() query: any) {
    try {
      const result = await this.versionHistoryService.findAll(query);
      return { data: result.data, message: result.message, status: 200 };
    } catch (error) {
      return { error: error.message, status: 500 }; 
    }
  }


  @Public()
  @Get(':id')
  async findOne(@Param('id') id: string) {
    try {
      const result = await this.versionHistoryService.findOne(+id);
      return { data: result.data, message: result.message, status: 200 }; 
    } catch (error) {
      return { error: error.message, status: 404 }; 
    }
  }

  @Put(':id')
  async update(@Param('id') id: string, @Body() updateVersionHistoryDto: UpdateVersionHistoryDto) {
    try {
      const result = await this.versionHistoryService.update(id, updateVersionHistoryDto);
      return { data: result.data, message: result.message, status: 200 };
    } catch (error) {
      return { error: error.message, status: 404 }; 
    }
  }

  @HttpCode(204) 
  @Delete(':id')
  async remove(@Param('id') id: string) {
    try {
      const result = await this.versionHistoryService.remove(id);
      return { message: result.message, status: 204 }; 
    } catch (error) {
      return { error: error.message, status: 404 }; 
  }
}
}