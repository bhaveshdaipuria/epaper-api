import * as Brevo from '@getbrevo/brevo';
import { Logger } from '@nestjs/common';

export class EmailProvider {
  private readonly apiInstance: Brevo.TransactionalEmailsApi;
  private readonly logger = new Logger(EmailProvider.name);

  constructor() {
    const apiKey = process.env.SIB_KEY;
    this.apiInstance = this.initializeApiClient(apiKey);
  }

  private initializeApiClient(apiKey: string): Brevo.TransactionalEmailsApi {
    const defaultClient = Brevo.ApiClient.instance;
    const apiKeyAuth = defaultClient.authentications['api-key'];
    apiKeyAuth.apiKey = apiKey;

    return new Brevo.TransactionalEmailsApi();
  }

  async sendEmail(
    subject: string,
    sender: object,
    to: object,
    replyTo: object,
    htmlContent: string,
  ): Promise<void> {
    const sendSmtpEmail = this.createSendSmtpEmail(
      subject,
      sender,
      to,
      replyTo,
      htmlContent,
    );

    try {
      await this.apiInstance.sendTransacEmail(sendSmtpEmail);
      this.logger.log(`Email sent to: ${JSON.stringify(to)}`);
    } catch (error) {
      this.handleEmailError(error, to);
    }
  }

  private createSendSmtpEmail(
    subject: string,
    sender: object,
    to: object,
    replyTo: object,
    htmlContent: string,
  ): Brevo.SendSmtpEmail {
    const sendSmtpEmail = new Brevo.SendSmtpEmail();

    sendSmtpEmail.subject = subject;
    sendSmtpEmail.htmlContent = htmlContent;
    sendSmtpEmail.sender = sender;
    sendSmtpEmail.to = to;
    sendSmtpEmail.replyTo = replyTo;

    return sendSmtpEmail;
  }

  handleEmailError(error: any, to: object): void {
    this.logger.error(`Error sending email to ${to}: Error ${error}`, error);
    throw new Error('Failed to send email');
  }
}
