import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AiProvider } from './ai-provider.interface';
import { GeminiAiProvider } from './providers/gemini-ai.provider';
import { MockAiProvider } from './providers/mock-ai.provider';
import { OllamaAiProvider } from './providers/ollama-ai.provider';

@Injectable()
export class AiProviderFactory {
  constructor(
    private readonly configService: ConfigService,
    private readonly mockProvider: MockAiProvider,
    private readonly geminiProvider: GeminiAiProvider,
    private readonly ollamaProvider: OllamaAiProvider,
  ) {}

  getProvider(override?: string): AiProvider {
    const configured = (override ?? this.configService.get<string>('AI_PROVIDER') ?? 'mock')
      .trim()
      .toLowerCase();

    switch (configured) {
      case 'gemini':
        return this.geminiProvider;
      case 'ollama':
        return this.ollamaProvider;
      case 'mock':
      default:
        return this.mockProvider;
    }
  }
}
