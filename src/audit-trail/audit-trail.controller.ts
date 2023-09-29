import { Controller, Get, Post, Body } from '@nestjs/common';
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

  @Post()
  async createAudit(@Body() auditDto: AuditTrailDto): Promise<any> {
    const createdAudit = await this.auditTrailService.createAuditTrail(auditDto);
    return createdAudit;
  }
}
