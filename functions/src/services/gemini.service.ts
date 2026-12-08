import { GoogleGenAI, Type } from '@google/genai';
import { CATEGORY_DEFINITIONS } from '../../../shared/categories.config.js';
import { imageAnalysisResponseSchema } from '../../../shared/reportValidation.schema.js';
import type {
  ClaimAnswer,
  ImageReferenceType,
  ReportCategory,
  VerificationQuestionWithAnswer,
} from '../../../shared/types.js';

export class GeminiUnavailableError extends Error {
  public readonly statusCode: number;

  constructor(message: string, statusCode = 503) {
    super(message);
    this.name = 'GeminiUnavailableError';
    this.statusCode = statusCode;
  }
}

export interface AnalyzeImageInput {
  category: ReportCategory;
  referenceType: ImageReferenceType;
  imageBase64?: string;
  mimeType?: string;
  userDescription?: string;
}

export interface RawGeminiAnalysis {
  summary: string;
  attributes: Record<string, string | undefined>;
  suggestedTags: string[];
  suggestedVerificationQuestions: string[];
  confidenceNote: string;
}

const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';

function getGeminiClient(): { client: GoogleGenAI; model: string } {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new GeminiUnavailableError(
      'GEMINI_API_KEY is not configured on the server. Configure functions/.env to enable Gemini multimodal analysis.',
      503,
    );
  }
  const useVertexAi = process.env.GEMINI_VERTEXAI === 'true';
  const configured = process.env.GEMINI_MODEL?.trim();
  // Upgrade legacy gemini-2.5-flash automatically when unavailable to new API keys
  const model =
    !configured || configured === 'gemini-2.5-flash'
      ? DEFAULT_GEMINI_MODEL
      : configured;
  return {
    client: new GoogleGenAI(useVertexAi ? { apiKey, vertexai: true } : { apiKey }),
    model,
  };
}

async function generateWithFallback(
  client: GoogleGenAI,
  model: string,
  params: Omit<Parameters<GoogleGenAI['models']['generateContent']>[0], 'model'>,
) {
  try {
    return await client.models.generateContent({ model, ...params });
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (
      model !== DEFAULT_GEMINI_MODEL &&
      (msg.includes('404') || msg.includes('NOT_FOUND') || msg.includes('no longer available'))
    ) {
      return await client.models.generateContent({
        model: DEFAULT_GEMINI_MODEL,
        ...params,
      });
    }
    if (msg.includes('503') || msg.includes('UNAVAILABLE')) {
      await new Promise((resolve) => setTimeout(resolve, 600));
      return await client.models.generateContent({ model, ...params });
    }
    throw err;
  }
}

function buildCategoryPrompt(
  category: ReportCategory,
  referenceType: ImageReferenceType,
  userDescription?: string,
): string {
  const def = CATEGORY_DEFINITIONS[category];
  const attributeList = def.attributeFields
    .map((f) => `- ${f.key} (${f.label}): ${f.placeholder}`)
    .join('\n');

  const refContext: Record<ImageReferenceType, string> = {
    actual_photo:
      'The user supplied an actual photograph. Extract only observable visual characteristics without asserting legal ownership or photo provenance.',
    ai_generated:
      'The user supplied an AI-generated reference image representing how the item/vehicle/pet looks. Treat visual details as approximate reference cues rather than exact photographic proof.',
    rough_sketch:
      'The user supplied a rough sketch or drawing. Interpret the depicted shape, proportions, markings, and written labels thoughtfully while noting visual uncertainty.',
  };

  return [
    `You are an objective multimodal intake analyst for TRACEGRID, a unified recovery platform.`,
    `Target Category: ${def.label} (${category}).`,
    `User-selected reference type: ${referenceType}. ${refContext[referenceType]}`,
    userDescription
      ? `User description context: "${userDescription}"`
      : 'No additional user description was provided.',
    '',
    'Extract structured attributes strictly for these keys:',
    attributeList,
    '',
    'Safety & privacy rules:',
    '- NEVER include full license plate numbers, phone numbers, emails, ID numbers, or street addresses in summary, attributes, or suggestedTags.',
    '- NEVER claim an image is authentic or AI-generated beyond what the user selected.',
    '- Generate 4 to 8 concise lowercase public search tags.',
    '- Suggest 2 to 3 private ownership verification questions suitable for confirming true ownership (focused on hidden details, contents, or non-public identifiers).',
    '- Provide an honest confidenceNote explaining any visual ambiguity or sketch/reference limitations.',
  ].join('\n');
}

export async function analyzeWithGemini(
  input: AnalyzeImageInput,
): Promise<RawGeminiAnalysis> {
  const { client, model } = getGeminiClient();
  const prompt = buildCategoryPrompt(
    input.category,
    input.referenceType,
    input.userDescription,
  );

  const parts: Array<
    | { text: string }
    | { inlineData: { mimeType: string; data: string } }
  > = [{ text: prompt }];

  if (input.imageBase64 && input.mimeType) {
    const cleanBase64 = input.imageBase64.replace(/^data:[^;]+;base64,/, '');
    parts.push({
      inlineData: {
        mimeType: input.mimeType,
        data: cleanBase64,
      },
    });
  }

  if (parts.length === 1 && !input.userDescription?.trim()) {
    throw new GeminiUnavailableError(
      'Provide either an image or a description for Gemini analysis.',
      400,
    );
  }

  const def = CATEGORY_DEFINITIONS[input.category];
  const attributeProperties: Record<string, { type: Type; description: string }> = {};
  for (const field of def.attributeFields) {
    attributeProperties[field.key] = {
      type: Type.STRING,
      description: `${field.label} (${field.placeholder})`,
    };
  }

  try {
    const response = await generateWithFallback(client, model, {
      contents: [{ role: 'user', parts }],
      config: {
        temperature: 0.2,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: {
              type: Type.STRING,
              description: 'Concise 1-2 sentence factual description of the subject.',
            },
            attributes: {
              type: Type.OBJECT,
              properties: attributeProperties,
            },
            suggestedTags: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            suggestedVerificationQuestions: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            confidenceNote: {
              type: Type.STRING,
              description: 'Note on visual clarity, sketch interpretation, or limitations.',
            },
          },
          required: [
            'summary',
            'attributes',
            'suggestedTags',
            'suggestedVerificationQuestions',
            'confidenceNote',
          ],
        },
      },
    });

    const rawText = response.text?.trim();
    if (!rawText) {
      throw new GeminiUnavailableError('Gemini returned an empty response.', 502);
    }

    const parsedJson = JSON.parse(rawText);
    const validated = imageAnalysisResponseSchema.parse(parsedJson);
    return validated;
  } catch (error) {
    if (error instanceof GeminiUnavailableError) throw error;
    const message = error instanceof Error ? error.message : 'Unknown Gemini API error';
    throw new GeminiUnavailableError(`Gemini analysis failed: ${message}`, 502);
  }
}

export async function evaluateClaimConsistencyWithGemini(
  questions: VerificationQuestionWithAnswer[],
  claimantAnswers: ClaimAnswer[],
): Promise<string> {
  if (questions.length === 0 || claimantAnswers.length === 0) {
    return 'No owner verification questions were configured for automated consistency review.';
  }

  const pairs = questions.map((q) => {
    const ans = claimantAnswers.find((a) => a.questionId === q.id);
    return {
      question: q.prompt,
      ownerExpected: q.expectedAnswer,
      claimantProvided: ans?.answer ?? '(not answered)',
    };
  });

  try {
    const { client, model } = getGeminiClient();
    const response = await generateWithFallback(client, model, {
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: [
                'Compare the owner expected answers against the claimant answers below.',
                'Provide a brief 2-3 sentence objective advisory summary noting agreements and discrepancies.',
                'Do NOT declare legal ownership; explicitly remind the owner to make the final decision.',
                JSON.stringify(pairs),
              ].join('\n'),
            },
          ],
        },
      ],
      config: { temperature: 0.1 },
    });

    return (
      response.text?.trim() ||
      'Advisory review could not be generated. Please compare answers manually.'
    );
  } catch {
    return 'AI consistency advisory unavailable right now. Please review the claimant answers manually.';
  }
}
