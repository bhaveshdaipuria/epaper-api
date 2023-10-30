export class AuditTrailDto {
  readonly action: string | String;
  readonly objectType: string | String;
  readonly changes: Array<{
    fieldName: string | String;
    oldValue: any;
    newValue: any;
  }>;
  readonly updatedBy?: { isSystem: boolean; userId: string | String };
  readonly createdBy?: { isSystem: boolean; userId: string | String };
}
