import { Controller, Get } from '@nestjs/common';
import { SchedulerService } from './scheduler.service';
import { Public } from 'src/auth/common/decorators';

@Controller('scheduler')
export class SchedulerController {
    constructor(
        private readonly schedulerService : SchedulerService
    ){}

    @Public()
    @Get()
    convertPdfToImage(){
        this.schedulerService.processPdfsToImages()
    
    }



}
