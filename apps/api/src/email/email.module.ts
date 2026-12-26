import { Global, Module } from '@nestjs/common';
import { EmailService } from './email.service';
import { MockEmailProvider } from './mock-email.provider';
import { SmtpEmailProvider } from './smtp-email.provider';

@Global()
@Module({
  providers: [EmailService, SmtpEmailProvider, MockEmailProvider],
  exports: [EmailService],
})
export class EmailModule {}
