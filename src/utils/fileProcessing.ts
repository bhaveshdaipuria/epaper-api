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
  console.log("replaceing date with timestamp...",new Date().toISOString())
  const timestamp = new Date().toISOString().replace(/[-T:.Z]/g, '').slice(0, 14).toLowerCase();
  if(prefix)
  return `${prefix}_${timestamp}`;
  return timestamp
}
const getFolderStructure = (date?: Date,editionCode?: string, groupCode? : string, magazineName? : string) => {
  let month = convertToTwoDigits(date.getUTCMonth() + 1); //months from 1-12
  let day = convertToTwoDigits(date.getUTCDate());
  let year = date.getUTCFullYear();
  let folder, fileName;


  if(magazineName){
    //date_magazineName_pageNo
    //magazine/year/month/date/magazine_name/pageNo 
    folder = `${year}/${month}/${day}/${magazineName.toLowerCase()}`;
  }
  else{
    folder = `${year}/${month}/${day}/${groupCode}/${editionCode}`;
  }

  console.log("replacing folder with underscore and lowercase", folder);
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

const extractPageNumber = (fileName) : number=>{
  const regex = /(\d+)(?=_|\.)/;
    const match = fileName.match(regex);

    if (match && match[1]) {
        return parseInt(match[1]);
    }

    return null;
}

export const extractAdmLocal = (
  zipFile: any,
  folder: string
) => {
  let zipFilePath = zipFile.path
  let pageNo = 1;
  let pages = [];


  let zipFolderName = zipFilePath.split(
    process.env.SSH_SERVER_ZIP_PATH + folder + '/',
  )[1];
  console.log("zip file path recieved = ",zipFilePath, folder)
  console.log("replacing zip folder: " + zipFolderName)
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
          pageNo = extractPageNumber(extractedEntryName)
          let fileName = generateFileNameWithTimestamp(extractedEntryName.split('.pdf')[0]).toLowerCase();
        
          zip.extractEntryTo(
            entry,
            process.env.SSH_SERVER_PDF_PATH + folder + `/${pageNo}/`,
            false,
            true,
          );
          renameFilePath(
            `${process.env.SSH_SERVER_PDF_PATH}${folder}/${pageNo}/${extractedEntryName}`,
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


export const renameZipFile = (uuid, editionCode,groupCode, date, magazine) => {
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

    console.log(`Archiving........`)
    let pdfSourceFolderPath,imageFolderPath, targetFolderPath;
   
    const pdfHome = process.env.SSH_SERVER_PDF_PATH;
    const imageHome = process.env.SSH_SERVER_IMAGE_HOME;
    const archiveHome =  process.env.SSH_SERVER_ARCHIVE_PATH;



    if (process.env.NODE_ENV === 'local') {
      let dir = path.resolve(__dirname, '../../'); //resolving dirname because dirname points to dist folder
      imageFolderPath =  path.join(dir, imageHome, pageFolder)
      pdfSourceFolderPath = path.join(dir, pdfHome, pageFolder);
      targetFolderPath = path.join(dir, archiveHome, pageFolder);
    }
    else{
      imageFolderPath = path.join(imageHome, pageFolder)
      pdfSourceFolderPath = path.join( pdfHome, pageFolder);
      targetFolderPath = path.join(archiveHome, pageFolder);
      
    }
      ensureDirectoryPath(targetFolderPath);

   
      const sourceItemPath = path.join(pdfSourceFolderPath, pageName+'.pdf');
      const targetItemPath = path.join(targetFolderPath, pageName+'.pdf');
      const imagePath = path.join(imageFolderPath, pageName+'.jpg');
      const thumbnailPath = path.join(imageFolderPath, pageName+'_thumbnail.jpg');


      console.log("sourceItemPath: " + sourceItemPath)
      console.log("targetItemPath: " + targetItemPath)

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