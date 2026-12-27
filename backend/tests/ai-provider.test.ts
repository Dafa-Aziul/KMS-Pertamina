import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ThinkingLevel } from '@google/genai';
import { AiProvider } from '@/utils/ai-provider';

describe('AiProvider.buildGeminiThinkingConfig', () => {
  it('uses thinkingBudget for Gemini 2.5 models', () => {
    assert.deepEqual(AiProvider.buildGeminiThinkingConfig('gemini-2.5-flash'), {
      thinkingBudget: 0
    });
    assert.deepEqual(AiProvider.buildGeminiThinkingConfig('gemini-2.5-flash-lite'), {
      thinkingBudget: 0
    });
    assert.deepEqual(AiProvider.buildGeminiThinkingConfig('gemini-2.5-pro'), {
      thinkingBudget: 128
    });
  });

  it('uses thinkingLevel for Gemini 3 models', () => {
    assert.deepEqual(AiProvider.buildGeminiThinkingConfig('gemini-3-flash-preview'), {
      thinkingLevel: ThinkingLevel.MINIMAL
    });
    assert.deepEqual(AiProvider.buildGeminiThinkingConfig('gemini-3.8-flash'), {
      thinkingLevel: ThinkingLevel.MINIMAL
    });
    assert.deepEqual(AiProvider.buildGeminiThinkingConfig('gemini-3-pro-preview'), {
      thinkingLevel: ThinkingLevel.LOW
    });
  });

  it('omits thinkingConfig for Gemini 2.0, 1.5, and non-thinking models', () => {
    assert.equal(AiProvider.buildGeminiThinkingConfig('gemini-2.0-flash'), undefined);
    assert.equal(AiProvider.buildGeminiThinkingConfig('gemini-1.5-flash'), undefined);
    assert.equal(AiProvider.buildGeminiThinkingConfig('unknown-model'), undefined);
  });
});
