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
      const tempQuery = this.AuditTrailModel.aggregate([
        {
          $match: {
            objectId: id,
          },
        },
        {
          $unwind: {
            path: '$changes',
          },
        },
        {
          $project: {
            _id: '$changes._id',
            action: 1,
            collectionName: 1,
            fieldName: '$changes.fieldName',
            oldValue: '$changes.oldValue',
            newValue: '$changes.newValue',
            updatedBy: '$updatedBy.userName',
            updatedAt: 1,
          },
        },
      ]);

      const total = await this.AuditTrailModel.aggregate([
        {
          $match: {
            objectId: id,
          },
        },
        {
          $unwind: {
            path: '$changes',
          },
        },
        {
          $project: {
            _id: '$changes._id',
            action: 1,
            collectionName: 1,
            fieldName: '$changes.fieldName',
            oldValue: '$changes.oldValue',
            newValue: '$changes.newValue',
            updatedBy: '$updatedBy.userName',
            updatedAt: 1,
          },
        },
      ]).count('count');

      const features = new APIFeatures(tempQuery, query)
        .filter('aggregate')
        .sort()
        .paginate();

      const doc = await features.query;

      return {
        results: doc.length,
        total: total[0].count,
        data: doc,
      };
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
    objectId: mongoose.Types.ObjectId,
    existData?: any,
    newData?: any,
  ) => {
    let changes = [];

    const ignoredKeys = [
      '__v',
      'createdBy',
      'createdAt',
      'updatedAt',
      'updatedBy',
      'password',
    ];

    // if existData and newData is available then we perform Update
    if (existData && newData) {
      // Function for creating Update Audit Trail
      // Get all keys of the object
      let updateObjKeys = Object.keys(newData);

      // Traverse the object using keys
      updateObjKeys.forEach((key) => {
        const existingKeyValue = existData[key];
        const newKeyValue = newData[key];

        if (!ignoredKeys.includes(key)) {
          if (
            (Array.isArray(existingKeyValue) &&
              existingKeyValue.every(
                (item) => typeof item === 'object' && item !== null,
              )) ||
            (Array.isArray(newKeyValue) &&
              newKeyValue.every(
                (item) => typeof item === 'object' && item !== null,
              ))
          ) {
            newKeyValue.map((item, index) => {
              if (
                JSON.stringify(item.actions) !==
                JSON.stringify(existingKeyValue[index]['actions'])
              ) {
                changes.push({
                  fieldName: `${key}[${item.module}]`,
                  oldValue: JSON.stringify(existingKeyValue[index]['actions']),
                  newValue: JSON.stringify(item.actions),
                });
              }
            });
          } else if (
            typeof existingKeyValue === 'object' &&
            existingKeyValue !== null &&
            !mongoose.Types.ObjectId.isValid(existingKeyValue) &&
            !(existingKeyValue instanceof Date) &&
            !Array.isArray(existingKeyValue)
          ) {
            let nestedObjKeys = Object.keys(existingKeyValue['_doc']);
            nestedObjKeys.map((nestedKey) => {
              if (
                newKeyValue[nestedKey] !== undefined &&
                JSON.stringify(newKeyValue[nestedKey]) !==
                  JSON.stringify(existingKeyValue['_doc'][nestedKey])
              ) {
                changes.push({
                  fieldName: `${key}[${nestedKey}]`,
                  oldValue: JSON.stringify(existingKeyValue['_doc'][nestedKey]),
                  newValue: JSON.stringify(newKeyValue[nestedKey]),
                });
              }
            });
          } else if (
            typeof newKeyValue === 'object' &&
            newKeyValue !== null &&
            !mongoose.Types.ObjectId.isValid(existingKeyValue) &&
            !(existingKeyValue instanceof Date) &&
            !Array.isArray(existingKeyValue)
          ) {
            let nestedObjKeys = Object.keys(newKeyValue);

            nestedObjKeys.map((nestedKey) => {
              changes.push({
                fieldName: `${key}[${nestedKey}]`,
                oldValue: null,
                newValue: JSON.stringify(newKeyValue[nestedKey]),
              });
            });
          } else if (
            JSON.stringify(newKeyValue) !== JSON.stringify(existingKeyValue)
          ) {
            changes.push({
              fieldName: key,
              oldValue: JSON.stringify(existingKeyValue),
              newValue: JSON.stringify(newKeyValue),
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
        const newKeyValue = newData[key];
        if (!ignoredKeys.includes(key)) {
          if (
            Array.isArray(newKeyValue) &&
            newKeyValue.every(
              (item) => typeof item === 'object' && item !== null,
            )
          ) {
            newKeyValue.map((item, index) => {
              changes.push({
                fieldName: `${key}[${item.module}]`,
                oldValue: '',
                newValue: JSON.stringify(item.actions),
              });
            });
          } else {
            changes.push({
              fieldName: key,
              oldValue: '',
              newValue: JSON.stringify(newData[key]),
            });
          }
        }
      });
    }

    await this.auditTrailHelper(
      action,
      collectionName,
      changes,
      userId,
      userName,
      JSON.stringify(objectId).replace(/["']/g, ''),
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
