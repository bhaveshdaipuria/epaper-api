const fs = require('fs');
const AdmZip = require('adm-zip');
let path = require('path');
import { exec } from 'child_process';


/*********************************HELPERS*********************************************************************** */


export const ensureDirectoryPath = (directory: string) => {
  try {
    if (!fs.existsSync(directory)) {
      fs.mkdirSync(directory, { recursive: true });
    }
  } catch (error) {
    console.error(`Error creating directory: ${directory}`, error);
    throw error;
  }
};

export const executeLinuxCommand = (linuxCommand) => {
  return new Promise((resolve, reject) => {
    // Execute the Linux command using WSL
    if(process.env.NODE_ENV === 'local') linuxCommand =  'wsl '+ linuxCommand;
    exec(`${linuxCommand}`, (error, stdout, stderr) => {
    if (error) {
      console.error(`Error executing command: ${error.message}`);
      reject(stderr);
      return;
    }
    if (stderr) {
      console.error(`Error while executing ${linuxCommand} : ${stderr}`);
    }
    resolve(stdout? stdout : stderr);
  });
  })
}


export const getDate = (date: Date) => {
  let month = convertToTwoDigits(date.getUTCMonth() + 1) ; //months from 1-12
  let day = convertToTwoDigits(date.getUTCDate());
  let year = date.getUTCFullYear();
  return { day, month, year };
};
function convertToTwoDigits(number) {
  return number < 10 ? `0${number}` : number.toString();
}
export function generateFileNameWithTimestamp(prefix?) {
  const timestamp = new Date().toISOString().replace(/[-T:.Z]/g, '').slice(0, 14).toLowerCase();
  const filename = prefix ? `${prefix}_${timestamp}` : timestamp;
  const encodedFilename = encodeURIComponent(filename.trim());
  return encodedFilename;

}
const getFolderStructure = (date?: Date,editionCode?: string, groupCode? : string, magazineName? : string) => {
  let month = convertToTwoDigits(date.getUTCMonth() + 1); //months from 1-12
  let day = convertToTwoDigits(date.getUTCDate());
  let year = date.getUTCFullYear();
  let folder;


  if(magazineName){
    //date_magazineName_pageNo
    //magazine/year/month/date/magazine_name/pageNo 
    folder = `${year}/${month}/${day}/${magazineName.toLowerCase()}`;
  }
  else{
    folder = `${year}/${month}/${day}/${groupCode}/${editionCode}`;
  }

  folder = folder.replace(/ /g, '_').toLowerCase();

  return folder;
};

export const renameFilePath = (sourceFilePath, destinationFile) => {
  if (process.env.NODE_ENV === 'local') {
    let dir = path.resolve(__dirname, '../../'); //resolving dirname because dirname points to dist folder
    sourceFilePath = path.join(dir, sourceFilePath);
  }
  try {
    fs.renameSync(sourceFilePath, destinationFile)
  } catch (error) {
    console.error('Error while renaming file:', error);
  }
};




/*********************************UTILS*********************************************************************** */
export const extractZipAndSavePdfs = async (
  zipFile: any,
  editionCode: string,
  groupCode : string,
  date: Date,
  magazineName: string
): Promise<any> => {
  let folder = getFolderStructure(date, editionCode, groupCode, magazineName);
  ensureDirectoryPath(process.env.SSH_SERVER_PDF_PATH + folder);
  return await extractAdmLocal(zipFile, folder);
};

function extractPageNumber(fileName) {
  
  const parts = fileName.split('_'); // Splitting based on underscores
  
  // Check if there is a part that contains a number
  for (let i = parts.length - 1; i >= 0; i--) {
      const part = parts[i];
      const pageNumber = parseInt(part, 10);

      if (!isNaN(pageNumber)) {
          return convertToTwoDigits(pageNumber);
      }
  }

  // Return null or handle the case where the pattern is not found
  return null;
}






export const extractAdmLocal = (
  zipFile: any,
  folder: string
) => {
  let zipFilePath =process.env.SSH_SERVER_ZIP_PATH + zipFile.path
  let pageNo = 1;
  let pages = [];


  let zipFolderName = zipFilePath.split(
    process.env.SSH_SERVER_ZIP_PATH + folder + '/',
  )[1];
  zipFolderName = zipFolderName.replace('.zip', '').toLowerCase();


  return new Promise((resolve, reject) => {
    try {
      const zip = new AdmZip(zipFilePath);
      const zipEntries = zip.getEntries();

      zipEntries.forEach((entry: any) => {
        if (!entry.isDirectory) {
          //extract the zip files

          //the extracted entry name includes the name of the zip folder e.g. name = zipfolder/filename.pdf
          //so extract the zip folder name from the entry name
          let extractedEntryName = entry.entryName.split(`/`)[1] ? entry.entryName.split(`/`)[1] : entry.entryName
          let fileName = generateFileNameWithTimestamp(extractedEntryName.split('.pdf')[0]).toLowerCase();
          pageNo = extractPageNumber(encodeURIComponent(extractedEntryName.trim()))

          console.log("extractedEntryName", extractedEntryName)
          console.log("fileName", fileName)
          console.log("page number", pageNo);
          
    
          zip.extractEntryTo(
            entry,
            process.env.SSH_SERVER_PDF_PATH + folder + `/${pageNo}/`,
            false,
            true,
          );

          renameFilePath(
            `${process.env.SSH_SERVER_PDF_PATH}${folder}/${pageNo}/'${extractedEntryName}'`,
            `${process.env.SSH_SERVER_PDF_PATH}${folder}/${pageNo}/${fileName}.pdf`,
          );
        
          const pdfFile = `${folder}/${pageNo}/${fileName}.pdf`;
          const newPath = `${folder}/${pageNo}/`;
          
          pages.push({ name: fileName, folderPath : newPath, pdfFile, pageNo});
        }
      });

      zipFile.status = 'processed';
      zipFile.save();

      resolve(pages);
    } catch (error) {
      reject(error);
    }
  });
};


export const renameZipFile = (uuid, editionCode,groupCode, date, magazine?) => {
  try {
    let folder;
    if(magazine) folder = getFolderStructure(date,null, null,magazine)
    else folder = getFolderStructure(date, editionCode, groupCode);
    const zipPath = process.env.SSH_SERVER_ZIP_PATH + folder + '/' + uuid + '.zip'; 
    ensureDirectoryPath(process.env.SSH_SERVER_ZIP_PATH + folder);
    const tempZipPath = process.env.SSH_SERVER_TEMP_ZIP_PATH + uuid + '.zip';
    renameFilePath(tempZipPath, zipPath);
    return zipPath;
  } catch (error) {
    console.error('Error in renameZipFile:', error);
    throw error;
  }
};

export const buildZipFile = async (uuid) => {
  try {
    const chunkFolder = process.env.SSH_SERVER_CHUNK_PATH + uuid;
    const zipPath = process.env.SSH_SERVER_ZIP_PATH + 'temp/' + uuid + '.zip';
    ensureDirectoryPath(process.env.SSH_SERVER_ZIP_PATH + 'temp/');
  
    // read all chunk file paths
    const filePaths = fs.readdirSync(chunkFolder);
    const writeStream = fs.createWriteStream(zipPath, { flags: 'w' });
    const promises = [];

    for (const filePath of filePaths) {
      const chunkPath = path.join(chunkFolder, filePath);
      const chunkData = fs.readFileSync(chunkPath);
      writeStream.write(chunkData);

      //   // Delete the chunk file after writing it to the zip
      fs.unlinkSync(chunkPath);
    }

    // Close the writeStream to finalize the zip file
    // writeStream.end();

    // // Wrap the writeStream end in a Promise
    const endPromise = new Promise((resolve) => {
      writeStream.end(() => {
        resolve(zipPath);

        fs.rm(chunkFolder, { recursive: true }, (err) => {
          if (err) {
            console.error(`Error deleting chunk folder: ${err}`);
          } else {
            console.log(`Deleted chunk folder: ${chunkFolder}`);
          }
        });



      });
    });

    promises.push(endPromise);

    // Wait for all promises to resolve
    await Promise.all(promises);

    return zipPath;
  } catch (error) {
    throw new Error(error);
  }
};

export const deleteFile = (path: string): void => {
  exec(`rm ${path}`, (error, stdout, stderr) => {
    if (error) {
      console.error(`Error deleting file: ${error.message}`);
      return;
    }
    if (stderr) {
      console.error(`Error deleting file: ${stderr}`);
      return;
    }
    console.log(`File ${path} deleted successfully`);
  });
}


export const archivePage = (pageFolder, pageName) => {
  try {
    let pdfSourceFolderPath, imageFolderPath, targetFolderPath;

    const pdfHome = process.env.SSH_SERVER_PDF_PATH;
    const imageHome = process.env.SSH_SERVER_IMAGE_PATH;
    const archiveHome = process.env.SSH_SERVER_ARCHIVE_PATH;


    if (process.env.NODE_ENV === 'local') {
      let dir = path.resolve(__dirname, '../../'); //resolving dirname because dirname points to dist folder
      imageFolderPath = path.join(dir, imageHome, pageFolder);
      pdfSourceFolderPath = path.join(dir, pdfHome, pageFolder);
      targetFolderPath = path.join(dir, archiveHome, pageFolder);
    } else {
      imageFolderPath = path.join(imageHome, pageFolder);
      pdfSourceFolderPath = path.join(pdfHome, pageFolder);
      targetFolderPath = path.join(archiveHome, pageFolder);
    }

    ensureDirectoryPath(targetFolderPath);

    const sourceItemPath = path.join(pdfSourceFolderPath, pageName + '.pdf');
    const targetItemPath = path.join(targetFolderPath, pageName + '.pdf');
    const imagePath = path.join(imageFolderPath, pageName + '.jpg');
    const thumbnailPath = path.join(imageFolderPath, pageName + '_thumbnail.jpg');



    try {
      fs.renameSync(sourceItemPath, targetItemPath);

      deleteFile(imagePath);
      deleteFile(thumbnailPath);

      console.log(`Moved ${sourceItemPath} to ${targetItemPath}`);
    } catch (moveError) {
      console.error(`Error archiving moving ${sourceItemPath} to ${targetItemPath}: ${moveError}`);
    }
  } catch (error) {
    console.error(`An error occurred: ${error}`);
  }
};

