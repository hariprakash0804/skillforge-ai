import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type {
  AiGenerationRequest,
  AiGenerationResult,
  AiProvider,
} from '../ai-provider.interface';

@Injectable()
export class OllamaAiProvider implements AiProvider {
  readonly name = 'ollama';
  readonly model: string;

  constructor(private readonly configService: ConfigService) {
    this.model = this.configService.get<string>('OLLAMA_MODEL') ?? 'llama3.2';
  }

  async generate(request: AiGenerationRequest): Promise<AiGenerationResult> {
    const baseUrl = (
      this.configService.get<string>('OLLAMA_BASE_URL') ?? 'http://localhost:11434'
    ).replace(/\/+$/, '');
    const timeoutMs = Number(this.configService.get<string>('AI_TIMEOUT_MS') ?? 30000);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(`${baseUrl}/api/generate`, {
        method: 'POST',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: this.model,
          system: request.systemPrompt,
          prompt: request.userPrompt,
          stream: false,
          ...(request.jsonMode ? { format: 'json' } : {}),
          options: {
            temperature: request.temperature ?? 0.3,
          },
        }),
      });

      if (!response.ok) {
        throw new ServiceUnavailableException(`Ollama returned HTTP ${response.status}`);
      }

      const data = (await response.json()) as {
        response?: string;
        prompt_eval_count?: number;
        eval_count?: number;
      };

      const text = data.response ?? '';
      const promptTokens = data.prompt_eval_count ?? 0;
      const completionTokens = data.eval_count ?? 0;

      return {
        text,
        provider: this.name,
        model: this.model,
        promptTokens,
        completionTokens,
        totalTokens: promptTokens + completionTokens,
        estimatedCostUsd: 0,
      };
    } finally {
      clearTimeout(timer);
    }
  }
}
