import { Controller, Get, Post, Body, Param, Query } from '@nestjs/common';
import { AuditTrailService } from './audit-trail.service'; // Rename the service import
import { AuditTrailDto } from './audit-trail.dto'; // Rename the DTO import

@Controller('audit-trail') // Update the route path
export class AuditTrailController {
  constructor(private readonly auditTrailService: AuditTrailService) {}

  @Get()
  async getAllAuditEntries(): Promise<any[]> {
    const auditEntries = await this.auditTrailService.getAllAuditTrailEntries();
    return auditEntries;
  }

  @Get(':id')
  async getAuditEntriesById(@Query() query: string, @Param('id') id: string) {
    const auditEntries = await this.auditTrailService.getAuditTrailEntriesById(
      query,
      id,
    );
    return auditEntries;
  }

  @Post()
  async createAudit(@Body() auditDto: AuditTrailDto): Promise<any> {
    const createdAudit =
      await this.auditTrailService.createAuditTrail(auditDto);
    return createdAudit;
  }
}

// db.editionpublisheds.insertOne(
//   editionId: '651670fdeccbf62d86f8a153',
//   groupId: '65154b08ca948d907283d449',
//   editionName: 'RANCHI-CITY',
//   name : "RANCHI-CITY",
//   noOfPages: '12'
// );
