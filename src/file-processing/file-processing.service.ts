import { Injectable, Logger } from '@nestjs/common';
import { exec } from 'child_process';
import { Cron } from '@nestjs/schedule';
import { PageService } from 'src/page/page.service';
import {
  ensureDirectoryPath, renameFilePath,
} from 'src/utils/fileProcessing';
import { cropImageDto } from './file-processing.dto';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';


@Injectable()
export class SchedulerService {
  constructor(
    private readonly PageService: PageService,
    @InjectQueue('pdf-to-image') private queue : Queue
  ) {}
  private readonly logger = new Logger(SchedulerService.name);

// testing pdf to image processing on server

  convertPdfToImage(inputPdfPath, outputImagePath,outputImageThumbnailPath, page, resolution = 300, format = 'jpeg') {
    const command1 = `pdftocairo -r 200 -jpeg ${inputPdfPath} ${outputImagePath}`;
    

    exec(command1, async (error, stdout, stderr) => {
      if (error) {
        console.error('Error converting PDF to image:', error);
      }
       else {
        console.log("stdout output", stdout);
        this.logger.log('PDF converted to image successfully:', outputImagePath);
        
  
        // Resize the image
        const command2 = `convert -interlace line ${outputImagePath} -resize 1932x -quality 70 ${outputImagePath}`;

        
        
        const extraCharacters = '-1.jpg'
        renameFilePath(outputImagePath+extraCharacters,outputImagePath)

        


        exec(command2, (error2, stdout2, stderr2) => {
          if (error2) {
            console.error('Error resizing the image:', error2);
          } else {
            this.convertPdfToThumbnail(outputImagePath, outputImageThumbnailPath, page)
            this.logger.log('Resized executed successfully');
          }
        });
      }
    });
  }
  
convertPdfToThumbnail(outputImagePath, outputThumbnailPath, page, resolution = 72, size = '200x200') {
  const format = 'jpeg';
  const command = `convert ${outputImagePath} -thumbnail 400x400 ${outputThumbnailPath}`;

  exec(command, async (error, stdout, stderr) => {
    if (error) {
      console.error('Error converting Image to thumbnail:', error);
    } 
    else if(stderr){
      console.error('Error converting Image to thumbnail:', stderr);
    }
    else {
      console.log('Image converted to thumbnail successfully:', outputThumbnailPath);
      page.status = 'processed';
      page.currentImage.image = outputImagePath.split("image/")[1]
      page.currentImage.thumbnail =  outputThumbnailPath.split("image/")[1]
      await page.save();
    }
  });
}
  @Cron('*/10 * * * *')
  async processPdfsToImages() {
    if(process.env.NODE_ENV==='local') return;


    const pages = await this.PageService.getUnprocessedPages();

    for(const page of pages) {


      const inputPdfPath = process.env.SSH_SERVER_PDF_PATH + page.currentImage.pdf;
      const outputImagePath = process.env.SSH_SERVER_IMAGE_PATH + page.folderPath + page.name + '.jpg';
      const outputImageThumbnailPath = process.env.SSH_SERVER_IMAGE_PATH + page.folderPath + page.name + '_thumbnail.jpg';
      ensureDirectoryPath(process.env.SSH_SERVER_IMAGE_PATH + page.folderPath)
      // this.convertPdfToImage(inputPdfPath, outputImagePath,outputImageThumbnailPath, page)

      await this.queue.add('convert', { inputPdfPath, outputImagePath,outputImageThumbnailPath, page });
      console.log(`Added job to the queue for page ID ${page.id}.`); // Log when a job is added
    }

  }

  async retryProcessing(pageId){

    const page = await this.PageService.getPageById(pageId);
    const inputPdfPath = process.env.SSH_SERVER_PDF_PATH + page.currentImage.pdf;
    const outputImagePath = process.env.SSH_SERVER_IMAGE_PATH + page.folderPath + page.name + '.jpg';
    const outputImageThumbnailPath = process.env.SSH_SERVER_IMAGE_PATH + page.folderPath + page.name + '_thumbnail.jpg';
    ensureDirectoryPath(process.env.SSH_SERVER_IMAGE_PATH + page.folderPath)
    this.convertPdfToImage(inputPdfPath, outputImagePath,outputImageThumbnailPath, page)
 
  }

  cropImage(cropImageDto : cropImageDto){
    const {page, width, height, x, y} = cropImageDto

    const inputImagePath = process.env.SSH_SERVER_IMAGE_PATH + page.currentImage.image;
    const outputClipPath = process.env.SSH_SERVER_CLIP_PATH + page.folderPath;
    console.log("inputImagePath: " + inputImagePath)
    console.log("outputImagePath: " + outputClipPath)
    ensureDirectoryPath(outputClipPath)

    const command = `convert ${inputImagePath} -crop ${width}x${height}+${x}+${y} ${outputClipPath+page.name+'.jpg'}`;
    exec(command, (error, stdout, stderr) => {
      if (error) {
        console.error(`Error: ${error.message}`);
      }
      if (stderr) {
        console.error(`stderr: ${stderr}`);
      }
      console.log(`stdout: ${stdout}`);
      return outputClipPath
    });
    return outputClipPath
  }






}