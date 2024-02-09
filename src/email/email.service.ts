import {
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { CreateEmailDto } from './dto/create-email.dto';
import { UpdateEmailDto } from './dto/update-email.dto';
import { EmailProvider } from './email.provider';
import { EditionService } from 'src/edition/edition/edition.service';
import { PublishedEditionService } from 'src/edition/published-edition/published-edition.service';
import { Cron, Timeout } from '@nestjs/schedule';

@Injectable()
export class EmailService {
  private readonly logger = new Logger('Email');
  constructor(
    private readonly emailProvider: EmailProvider,
    private readonly EditionService: EditionService,
    private readonly PublishedEditionService: PublishedEditionService,
  ) {}

  // @Cron('0 2 * * *')
  @Timeout(0)
  async generateReport() {
    try {
      const publishedEditionMap = await this.buildPublishedEditionMap();

      const missingPublishedEditions =
        await this.findMissingPublishedEditions(publishedEditionMap);

      const inconsistentPageCount =
        await this.findInconsistentPageCount(publishedEditionMap);

      const htmlContent = this.generateHtmlContent(
        missingPublishedEditions,
        inconsistentPageCount,
      );

      const subject = `Daily Report ${this.getCurrentFormattedDate()}`;
      const sender = {
        name: 'Prabhat Khabar',
        email: 'admin@prabhatkhabar.com',
      };
      const to = [
        { name: 'Reeti Sharma', email: 'reetisharma1027@gmail.com' },
        {
          name: 'Reeti Sharma',
          email: 'reeti@astconsulting.in',
        },
        // { name: 'ADMIN-KOLKATA', email: 'epaper.kolkata@prabhatkhabar.in' },
        // { name: 'admin-ranchi', email: 'noc@prabhatkhabar.in' },
        // {
        //   name: 'ADMIN-JAMSHEDPUR',
        //   email: 'epaper.jamshedpur@prabhatkhabar.in',
        // },
        // {
        //   name: 'ADMIN-MUZAFFARPUR',
        //   email: 'epaper.muzaffarpur@prabhatkhabar.in',
        // },
        // {
        //   name: 'ADMIN-BHAGALPUR',
        //   email: 'epaper.bhagalpur@prabhatkhabar.in',
        // },
        // { name: 'ADMIN-DHANBAD', email: 'epaper.dhanbad@prabhatkhabar.in' },
        // { name: 'admin-patna', email: 'epaper.patna@prabhatkhabar.in' },
        // {
        //   name: 'ADMIN-DEOGHAR',
        //   email: 'epaper.deoghar@prabhatkhabar.in',
        // },
        // {
        //   name: 'nikitajessica',
        //   email: 'nikitajessica.francis@prabhatkhabar.in',
        // },
        // { name: 'ADMIN-GAYA', email: 'epaper.gaya@prabhatkhabar.in' },
        // { name: 'ADMIN-SANTOSH', email: 'santosh.kumar@prabhatkhabar.in' },
      ];
      const replyTo = {
        name: 'Prabhat Khabar',
        email: 'admin@prabhatkhabar.com',
      };

      await this.sendDailyUpdateEmail(
        subject,
        sender,
        to,
        replyTo,
        htmlContent,
      );

      this.logger.log('Email sent successfully.');

      return inconsistentPageCount;
    } catch (error) {
      this.logger.error(`Error: ${error.message}`);
    }
  }

  private async buildPublishedEditionMap() {
    const publishedEditionMap = new Map<string, any>();

    const publishedEditions =
      await this.PublishedEditionService.getPublishedEditions({
        date: this.getCurrentFormattedDate(),
      });

    for (const publishedEdition of publishedEditions.data) {
      publishedEditionMap.set(
        publishedEdition.editionName,
        publishedEdition.editionCode,
      );
    }

    return publishedEditionMap;
  }

  private async findMissingPublishedEditions(
    publishedEditionMap: Map<string, any>,
  ) {
    const missingPublishedEditions = [];

    const editions = await this.EditionService.getEditions({});

    for (const edition of editions.data) {
      if (!publishedEditionMap.has(edition.name)) {
        missingPublishedEditions.push(edition.name);
      }
    }

    return missingPublishedEditions;
  }

  private async findInconsistentPageCount(
    publishedEditionMap: Map<string, any>,
  ) {
    const inconsistentPageCount = [];

    const publishedEditions =
      await this.PublishedEditionService.getPublishedEditions({
        date: this.getCurrentFormattedDate(),
      });

    for (const publishedEdition of publishedEditions.data) {
      const pageCount = publishedEdition.noOfPages;
      const pageProcessed = publishedEdition.processedPages;
      const publishedEditionName = publishedEdition.editionName;

      if (pageProcessed != pageCount) {
        inconsistentPageCount.push({
          publishedEditionName,
          pageCount,
          pageProcessed,
        });
      }
    }

    return inconsistentPageCount;
  }

  private generateHtmlContent(
    missingPublishedEditions: string[],
    inconsistentPageCount: any[],
  ) {
    const htmlContent = `
    <!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    body {
      font-family: 'Arial', sans-serif;
      margin: 0;
      padding: 20px;
      background-color: #f4f4f4;
    }
    .container {
      max-width: 800px;
      margin: auto;
      background-color: #ffffff;
      padding: 20px;
      border-radius: 8px;
      box-shadow: 0 0 10px rgba(0, 0, 0, 0.1);
    }
    .table-container {
      margin-top: 20px;
      margin-bottom: 20px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 20px;
    }
    th, td {
      border: 1px solid #dddddd;
      text-align: left;
      padding: 12px;
    }
    th {
      background-color: #808080;
      font-size: 16px;
      color: #ffffff; /* White text on the orange background */
    }
    .section-title {
      font-size: 24px;
      font-weight: bold;
      margin-bottom: 10px;
      color: #e67716; /* Orange color for the section title */
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="section-title">Missing Published Editions ${this.getCurrentFormattedDate()}</div>
    <div class="table-container">
      <table>
        <tr>
          <th>Missing Published Editions</th>
        </tr>
        ${missingPublishedEditions
          .map((location) => `<tr><td>${location}</td></tr>`)
          .join('')}
      </table>
    </div>

    <div class="section-title">Inconsistent Page Count</div>
    <div class="table-container">
      <table>
        <thead>
          <tr>
            <th>Published Edition</th>
            <th>No.Of Pages</th>
            <th>Pages Processed</th>
          </tr>
        </thead>
        <tbody>
        ${inconsistentPageCount
          .map(
            (entry) => `
          <tr>
            <td>${entry.publishedEditionName}</td>
            <td>${entry.pageCount}</td>
            <td>${entry.pageProcessed}</td>
          </tr>`,
          )
          .join('')}
        </tbody>
      </table>
    </div>
  </div>
</body>
</html>
`;
    const htmlContent1 = `
              <html>
                <head>
                  <style>
                    body {
                      font-family: Arial, sans-serif;
                      margin: 0;
                      padding: 20px;
                      background-color: #f4f4f4;
                    }
                    .container {
                      max-width: 800px;
                      margin: auto;
                      background-color: #fff;
                      padding: 20px;
                      border-radius: 8px;
                      box-shadow: 0 0 10px rgba(0, 0, 0, 0.1);
                    }
                    .table-container {
                      margin-top: 20px;
                    }
                    table {
                      width: 100%;
                      border-collapse: collapse;
                      margin-top: 20px;
                    }
                    th, td {
                      border: 1px solid #dddddd;
                      text-align: left;
                      padding: 12px;
                    }
                    th {
                      background-color: #f2f2f2;
                    }
                    .section-title {
                      font-size: 24px;
                      font-weight: bold;
                      margin-bottom: 10px;
                    }
                  </style>
                </head>
                <body>
                  <div class="container">
                    <div class="section-title">Missing Published Editions Today</div>
                    <div class="table-container">
                      <table>
                        <tr>
                          <th>Missing Published Editions</th>
                        </tr>
                        ${missingPublishedEditions
                          .map((location) => `<tr><td>${location}</td></tr>`)
                          .join('')}
                      </table>
                    </div>

                    <div class="section-title">Inconsistent Page Count</div>
                    <div class="table-container">
                      <table>
                        <thead>
                          <tr>
                            <th>Published Edition Name</th>
                            <th>Page Count</th>
                            <th>Page Processed</th>
                          </tr>
                        </thead>
                        <tbody>
                          ${inconsistentPageCount
                            .map(
                              (entry) => `
                            <tr>
                              <td>${entry.publishedEditionName}</td>
                              <td>${entry.pageCount}</td>
                              <td>${entry.pageProcessed}</td>
                            </tr>`,
                            )
                            .join('')}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </body>
              </html>
            `;

    return htmlContent;
  }

  private getCurrentFormattedDate() {
    const currentDate = new Date();
    const year = currentDate.getFullYear();
    const month = (currentDate.getMonth() + 1).toString().padStart(2, '0');
    const day = currentDate.getDate().toString().padStart(2, '0');

    return `${year}-${month}-${day}`;
  }

  private async sendDailyUpdateEmail(
    subject: string,
    sender: { name: string; email: string },
    to: { name: string; email: string }[],
    replyTo: { name: string; email: string },
    htmlContent: string,
  ) {
    try {
      await this.emailProvider.sendEmail(
        subject,
        sender,
        to,
        replyTo,
        htmlContent,
      );
    } catch (error) {
      this.emailProvider.handleEmailError(error, to);
    }
  }
}
