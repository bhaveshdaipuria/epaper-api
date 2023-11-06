export class AuditTrailDto {
  readonly action: string | String;
  readonly collectionName: string | String;
  readonly objectId: string | String;
  readonly changes: Array<{
    fieldName: string | String;
    oldValue: any;
    newValue: any;
  }>;
  // readonly updatedBy?: { isSystem: boolean; userId: string | String };
  readonly updatedBy?: { userId: string | String; userName: string | String };
  readonly createdBy?: { userId: string | String; userName: string | String };
}
