import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type {
  AiGenerationRequest,
  AiGenerationResult,
  AiProvider,
} from '../ai-provider.interface';

@Injectable()
export class GeminiAiProvider implements AiProvider {
  readonly name = 'gemini';
  readonly model: string;

  constructor(private readonly configService: ConfigService) {
    this.model = this.configService.get<string>('GEMINI_MODEL') ?? 'gemini-1.5-flash';
  }

  async generate(request: AiGenerationRequest): Promise<AiGenerationResult> {
    const apiKey = this.configService.get<string>('GEMINI_API_KEY')?.trim();
    if (!apiKey) {
      throw new ServiceUnavailableException('GEMINI_API_KEY is not configured');
    }

    const timeoutMs = Number(this.configService.get<string>('AI_TIMEOUT_MS') ?? 15000);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(this.model)}:generateContent`;
      const response = await fetch(url, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: request.systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: request.userPrompt }] }],
          generationConfig: {
            temperature: request.temperature ?? 0.3,
            maxOutputTokens: request.maxTokens ?? 1500,
            ...(request.jsonMode ? { responseMimeType: 'application/json' } : {}),
          },
        }),
      });

      if (!response.ok) {
        throw new ServiceUnavailableException(`Gemini API returned HTTP ${response.status}`);
      }

      const data = (await response.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        usageMetadata?: {
          promptTokenCount?: number;
          candidatesTokenCount?: number;
          totalTokenCount?: number;
        };
      };

      const text = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
      const promptTokens = data.usageMetadata?.promptTokenCount ?? 0;
      const completionTokens = data.usageMetadata?.candidatesTokenCount ?? 0;
      const totalTokens = data.usageMetadata?.totalTokenCount ?? promptTokens + completionTokens;

      return {
        text,
        provider: this.name,
        model: this.model,
        promptTokens,
        completionTokens,
        totalTokens,
        estimatedCostUsd: 0,
      };
    } finally {
      clearTimeout(timer);
    }
  }
}
