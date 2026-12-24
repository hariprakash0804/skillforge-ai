import { Global, Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { OrganizationsModule } from '../organizations/organizations.module';
import { AiController } from './ai.controller';
import { AiProviderFactory } from './ai-provider.factory';
import { AiUsageService } from './ai-usage.service';
import { AiService } from './ai.service';
import { GeminiAiProvider } from './providers/gemini-ai.provider';
import { MockAiProvider } from './providers/mock-ai.provider';
import { OllamaAiProvider } from './providers/ollama-ai.provider';

@Global()
@Module({
  imports: [AuthModule, OrganizationsModule],
  controllers: [AiController],
  providers: [
    MockAiProvider,
    GeminiAiProvider,
    OllamaAiProvider,
    AiProviderFactory,
    AiUsageService,
    AiService,
  ],
  exports: [AiService, AiProviderFactory, AiUsageService],
})
export class AiModule {}
