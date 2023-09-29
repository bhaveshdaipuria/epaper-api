import { Injectable, Logger } from '@nestjs/common';
import { exec } from 'child_process';
import { Cron } from '@nestjs/schedule';
import { PageService } from 'src/page/page.service';
import {
  ensureDirectoryPath, renameFilePath,
} from 'src/utils/fileProcessing';


@Injectable()
export class SchedulerService {
  constructor(
    private readonly PageService: PageService,
  ) {}
  private readonly logger = new Logger(SchedulerService.name);

// testing pdf to image processing on server

  convertPdfToImage(inputPdfPath, outputImagePath,outputImageThumbnailPath, page, resolution = 300, format = 'jpeg') {
    const command1 = `pdftocairo -r 200 -jpeg ${inputPdfPath} ${outputImagePath}`;
    
    console.log("test")
    exec(command1, async (error, stdout, stderr) => {
      if (error) {
        console.error('Error converting PDF to image:', error);
      }
       else {
        console.log("stdout output", stdout);
        this.logger.log('PDF converted to image successfully:', outputImagePath);
        page.status = "processed";
        page.currentImage.image = outputImagePath;
        await page.save();
  
        // Resize the image
        const command2 = `convert -interlace line ${outputImagePath} -resize 1932x -quality 70 ${outputImagePath}`;

        
        
        const extraCharacters = '-1.jpg'
        renameFilePath(outputImagePath+extraCharacters,outputImagePath)

        


        exec(command2, (error2, stdout2, stderr2) => {
          if (error2) {
            console.error('Error resizing the image:', error2);
          } else {
            // renameFilePath(outputImagePath+'.jpg',outputImagePath)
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
      console.error('Error converting PDF to thumbnail:', error);
    } 
    else if(stderr){
      console.error('Error converting PDF to thumbnail:', stderr);
    }
    else {
      console.log('PDF converted to thumbnail successfully:', outputThumbnailPath);
      page.status = 'processed';
      page.currentImage.thumbnail =  outputThumbnailPath ;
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
      this.convertPdfToImage(inputPdfPath, outputImagePath,outputImageThumbnailPath, page)
      // this.convertPdfToThumbnail(inputPdfPath, outputImageThumbnailPath, page)
    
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






}