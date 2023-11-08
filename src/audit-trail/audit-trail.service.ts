import { Injectable, Logger } from '@nestjs/common';
import mongoose, { Model } from 'mongoose';
import { InjectModel } from '@nestjs/mongoose';
import { AuditTrailDto } from './audit-trail.dto'; // Import your AuditTrail DTO if needed
import { AuditTrail } from 'src/audit-trail/audit-trail.schema';
import { APIFeatures } from 'src/utils/apiFeatures';

@Injectable()
export class AuditTrailService {
  private readonly logger = new Logger(AuditTrailService.name);

  constructor(
    @InjectModel('AuditTrail')
    private readonly AuditTrailModel: Model<AuditTrail>,
  ) {}

  async getAllAuditTrailEntries(): Promise<AuditTrail[]> {
    try {
      const auditEntries = await this.AuditTrailModel.find().exec();
      return auditEntries;
    } catch (error) {
      throw new Error(
        `Failed to retrieve AuditTrail documents: ${error.message}`,
      );
    }
  }

  async getAuditTrailEntriesById(query: any, id: string) {
    try {
      const tempQuery = this.AuditTrailModel.find({
        objectId: id,
      });
      const total = await this.AuditTrailModel.find({
        objectId: id,
      }).count();

      const features = new APIFeatures(tempQuery, query)
        .search()
        .sort()
        .paginate();

      const doc = await features.query;

      return { results: doc.length, total, data: doc };
    } catch (error) {
      throw new Error(
        `Failed to retrieve AuditTrail documents: ${error.message}`,
      );
    }
  }

  //old object, new object, createdBy
  async createAuditTrail(auditTrailDto: AuditTrailDto): Promise<AuditTrail> {
    try {
      const auditTrail = new this.AuditTrailModel(auditTrailDto);
      const createdAuditTrail = await auditTrail.save();

      return createdAuditTrail;
    } catch (error) {
      throw new Error(`Failed to create AuditTrail entry: ${error.message}`);
    }
  }

  checkAndUpdateField = async (
    action: string,
    collectionName: string,
    userId: string,
    userName: string,
    existData?: any,
    newData?: any,
  ) => {
    let changes = [];
    let objectId;

    const ignoredKeys = [
      '__v',
      'createdBy',
      'createdAt',
      'updatedAt',
      'updatedBy',
    ];

    // if existData and newData is available then we perform Update
    if (existData && newData) {
      // Function for creating Update Audit Trail
      // Get all keys of the object
      let updateObjKeys = Object.keys(newData);

      objectId = existData['_doc']['_id'];

      // Traverse the object using keys
      updateObjKeys.forEach((key) => {
        const objProperty = existData[key];

        if (!ignoredKeys.includes(key)) {
          if (
            typeof objProperty === 'object' &&
            objProperty !== null &&
            !mongoose.Types.ObjectId.isValid(objProperty) &&
            !(objProperty instanceof Date) &&
            !Array.isArray(objProperty)
          ) {
            let nestedObjKeys = Object.keys(objProperty['_doc']);
            nestedObjKeys.map((nestedKey) => {
              if (
                newData[key][nestedKey] !== undefined &&
                JSON.stringify(newData[key][nestedKey]) !==
                  JSON.stringify(objProperty['_doc'][nestedKey])
              ) {
                changes.push({
                  fieldName: key,
                  oldValue: JSON.stringify({
                    [nestedKey]: objProperty['_doc'][nestedKey],
                  }),
                  newValue: JSON.stringify({
                    [nestedKey]: newData[key][nestedKey],
                  }),
                });
              }
            });
          } else if (
            typeof newData[key] === 'object' &&
            !mongoose.Types.ObjectId.isValid(objProperty) &&
            !(objProperty instanceof Date) &&
            !Array.isArray(objProperty)
          ) {
            let nestedObjKeys = Object.keys(newData[key]);

            nestedObjKeys.map((nestedKey) => {
              changes.push({
                fieldName: key,
                oldValue: null,
                newValue: JSON.stringify({
                  [nestedKey]: newData[key][nestedKey],
                }),
              });
            });
          } else if (
            JSON.stringify(newData[key]) !== JSON.stringify(existData[key])
          ) {
            changes.push({
              fieldName: key,
              oldValue: JSON.stringify(existData[key]),
              newValue: JSON.stringify(newData[key]),
            });
          }
        }
      });
    }
    // if only existData is available then we perform Delete
    else if (existData) {
      // Function for creating deletion Array For Audit Trail
      // Get all keys of the object
      let objKeys = Object.keys(existData['_doc']);

      objectId = existData['_doc']['_id'];

      // Traverse the object using keys
      objKeys.forEach((key) => {
        changes.push({
          fieldName: key,
          oldValue: JSON.stringify(existData[key]),
          newValue: '',
        });
      });
    }
    // if only newData is available then we perform Create
    else if (newData) {
      // For Create the Array for Audit Trail while creation
      // Get all keys of the object
      let objKeys = Object.keys(newData);

      // Traverse the object using keys
      objKeys.forEach((key) => {
        changes.push({
          fieldName: key,
          oldValue: '',
          newValue: JSON.stringify(newData[key]),
        });
      });
    }

    await this.auditTrailHelper(
      action,
      collectionName,
      changes,
      userId,
      userName,
      objectId,
    );
  };

  // Audit Trail Helper

  async auditTrailHelper(
    action: string,
    collectionName: string,
    changes: any[],
    userId: string,
    userName: string,
    objectId?: string,
  ) {
    try {
      const auditTrailDto: AuditTrailDto = {
        action,
        collectionName,
        objectId: objectId || null,
        changes,
        createdBy: {
          userId,
          userName,
        },
        updatedBy: {
          userId,
          userName,
        },
      };

      await this.createAuditTrail(auditTrailDto);
    } catch (error) {
      // Handle errors related to audit trail creation
      this.logger.error(`Error while creating audit trail: ${error.message}`);
    }
  }

  // You can add more service methods here for working with AuditTrail documents
}
