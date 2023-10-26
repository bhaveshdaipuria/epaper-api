import { Injectable, Logger } from '@nestjs/common';
import { Model } from 'mongoose';
import { InjectModel } from '@nestjs/mongoose';
import { AuditTrailDto } from './audit-trail.dto'; // Import your AuditTrail DTO if needed
import { AuditTrail } from 'src/audit-trail/audit-trail.schema';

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
    objectType: string,
    userId: string,
    existData?: any,
    newData?: any,
  ) => {
    let changes = [];

    if (existData && newData) {
      // Function for creating Update Audit Trail
      // Get all keys of the object
      let updateObjKeys = Object.keys(newData);

      // Traverse the object using keys
      updateObjKeys.forEach((key) => {
        // Check the existence of key
        const hasKey = key in existData;

        const objProperty = existData[key];
        if (typeof objProperty === 'object') {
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
          hasKey &&
          JSON.stringify(newData[key]) !== JSON.stringify(existData[key])
        ) {
          changes.push({
            fieldName: key,
            oldValue: JSON.stringify(existData[key]),
            newValue: JSON.stringify(newData[key]),
          });
        } else if (!hasKey) {
          changes.push({
            fieldName: key,
            oldValue: '',
            newValue: JSON.stringify(newData[key]),
          });
        }
      });
    } else if (existData) {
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
    } else if (newData) {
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

    await this.auditTrailHelper(action, objectType, changes, userId);
  };

  // Audit Trail Helper

  async auditTrailHelper(
    action: string,
    objectType: string,
    changes: any[],
    userId: string,
  ) {
    try {
      const auditTrailDto: AuditTrailDto = {
        action,
        objectType,
        changes,
        createdBy: {
          isSystem: false,
          userId,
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
