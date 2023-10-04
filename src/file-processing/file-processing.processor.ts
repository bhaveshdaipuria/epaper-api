import { Process, Processor } from '@nestjs/bull';
import { Job } from 'bull';
import { Injectable, Logger } from '@nestjs/common';
import { exec } from 'child_process';
import {
    ensureDirectoryPath, renameFilePath,
  } from 'src/utils/fileProcessing';
import { PageDocument } from 'src/schemas/page.schema';
import { PageService } from 'src/page/page.service';
@Injectable()
@Processor('pdf-to-image')
export class PdfConversionProcessor {
  private readonly logger = new Logger(PdfConversionProcessor.name);

  constructor(private readonly PageService: PageService){}

  @Process()
  async handleConvertJob(job: Job<any>) {
    const {inputPdfPath, outputImagePath,outputImageThumbnailPath, page}  = job.data
    try {
      //PDF TO IMAGE
      const command1 = `pdftocairo -r 200 -jpeg ${inputPdfPath} ${outputImagePath}`;
      exec(command1, async (error, stdout, stderr) => {
        if (error) {
          console.error('Error converting PDF to image:', error);
        }
         else {
          this.logger.log('PDF converted to image successfully:', outputImagePath);
  
          //remove the extra characters pdftocairo adds to the output image name
          const extraCharacters = '-1.jpg'
          renameFilePath(outputImagePath+extraCharacters,outputImagePath)
          
    
          //RESISZING THE IMAGE
          const command2 = `convert -interlace line ${outputImagePath} -resize 1932x -quality 70 ${outputImagePath}`;
          exec(command2, (error2, stdout2, stderr2) => {
            if (error2) {
              console.error('Error resizing the image:', error2);
            } else {
              this.logger.log('Resized executed successfully');

              //THUMBNAIL CREATION
              const format = 'jpeg';
              const command3 = `convert ${outputImagePath} -thumbnail 400x400 ${outputImageThumbnailPath}`;
              exec(command3, async (error, stdout, stderr) => {
                if (error) {
                  console.error('Error converting Image to thumbnail:', error);
                } 
                else if(stderr){
                  console.error('Error converting Image to thumbnail:', stderr);
                }
                else {
                  console.log('Image converted to thumbnail successfully:', outputImageThumbnailPath);
                  console.log('Updating page...', page)
                  try {
                    // const Page = await this.PageService.getPageById(page._id)
                    // Page.status = 'processed';
                    // Page.currentImage.image = outputImagePath.split("image/")[1]
                    // Page.currentImage.thumbnail =  outputImageThumbnailPath.split("image/")[1]
                    // await page.save();
                    await this.PageService.pageProcessed(page._id, outputImagePath.split("image/")[1], outputImageThumbnailPath.split("image/")[1])
                  } catch (error) {
                    console.log(`error updating page with id ${page._id} : ${error}`)
                  }
                  
                }
              });
            }
          });
        }
      });
      






      job.progress(100);
      return 'Conversion completed successfully';
    } catch (error) {
      // Handle errors and optionally retry the job
      this.logger.error(`Error converting PDF for job ID ${job.id}: ${error.message}`);
      throw error;
    }
  }


  convertPdfToImage(inputPdfPath, outputImagePath,outputImageThumbnailPath, page, resolution = 300, format = 'jpeg') {
    const command1 = `pdftocairo -r 200 -jpeg ${inputPdfPath} ${outputImagePath}`;
    

    exec(command1, async (error, stdout, stderr) => {
      if (error) {
        console.error('Error converting PDF to image:', error);
      }
       else {
        console.log("stdout output", stdout);
        this.logger.log('PDF converted to image successfully:', outputImagePath);

        //remove the extra characters pdftocairo adds to the output image name
        const extraCharacters = '-1.jpg'
        renameFilePath(outputImagePath+extraCharacters,outputImagePath)
        
  
        // Resize the image
        const command2 = `convert -interlace line ${outputImagePath} -resize 1932x -quality 70 ${outputImagePath}`;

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
  const command3 = `convert ${outputImagePath} -thumbnail 400x400 ${outputThumbnailPath}`;

  console.log("converting image to thumbnail...")
  console.log(outputImagePath, outputThumbnailPath, page )

  exec(command3, async (error, stdout, stderr) => {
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
}
