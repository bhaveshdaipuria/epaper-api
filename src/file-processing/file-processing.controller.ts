import { Controller, Get, Put, Post, Body  } from '@nestjs/common';
import { SchedulerService } from './file-processing.service';
import { Public } from 'src/auth/common/decorators';
import { cropImageDto } from './file-processing.dto';
import { Roles } from 'src/auth/common/decorators/roles.decorator';
import { UserRole } from 'src/schemas/user.schema';

@Controller('pdf-to-image')
export class SchedulerController {
    constructor(
        private readonly schedulerService : SchedulerService
    ){}

    @Roles(UserRole.SUPERADMIN, UserRole.ADMIN, UserRole.USER)    @Get()
    convertPdfToImage(){
        this.schedulerService.processPdfsToImages()
    }

    @Roles(UserRole.SUPERADMIN, UserRole.ADMIN, UserRole.USER)
    @Put('retry')
    RetryPdfToImage(pageId){
        return this.schedulerService.retryProcessing(pageId)
    }

    @Roles(UserRole.SUPERADMIN, UserRole.ADMIN, UserRole.USER)
    @Post('crop')
    cropImage(@Body() cropImageDto: cropImageDto){
        return this.schedulerService.cropImage(cropImageDto)
    }
    
}
