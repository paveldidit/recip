import { cuisines, diets, mealTypes } from '@recip/shared';

/**
 * JSON schemas for Claude's structured outputs. Every property is required;
 * "unknown" is expressed as null so the schema stays strict.
 */
const nullableInt = { type: ['integer', 'null'] } as const;
const nullableString = { type: ['string', 'null'] } as const;

export const recipeSchema = {
  type: 'object',
  additionalProperties: false,
  required: [
    'title',
    'description',
    'language',
    'servings',
    'servingsText',
    'prepTimeMin',
    'cookTimeMin',
    'totalTimeMin',
    'ingredients',
    'steps',
    'cuisineHints',
    'keywords',
  ],
  properties: {
    title: { type: 'string' },
    description: nullableString,
    language: { type: 'string', enum: ['de', 'en'] },
    servings: nullableInt,
    servingsText: nullableString,
    prepTimeMin: nullableInt,
    cookTimeMin: nullableInt,
    totalTimeMin: nullableInt,
    ingredients: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['text', 'group'],
        properties: { text: { type: 'string' }, group: nullableString },
      },
    },
    steps: { type: 'array', items: { type: 'string' } },
    cuisineHints: { type: 'array', items: { type: 'string' } },
    keywords: { type: 'array', items: { type: 'string' } },
  },
} as const;

export const recipeListSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['recipes'],
  properties: { recipes: { type: 'array', items: recipeSchema } },
} as const;

export const substitutionsSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['suggestions'],
  properties: { suggestions: { type: 'array', items: { type: 'string' } } },
} as const;

export const classificationSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['diet', 'cuisine', 'temperature', 'mealType', 'tags'],
  properties: {
    diet: { type: ['string', 'null'], enum: [...diets.map((d) => d.id), null] },
    cuisine: { type: ['string', 'null'], enum: [...cuisines.map((c) => c.id), null] },
    temperature: { type: ['string', 'null'], enum: ['hot', 'cold', null] },
    mealType: { type: 'array', items: { type: 'string', enum: mealTypes.map((m) => m.id) } },
    tags: { type: 'array', items: { type: 'string' } },
  },
} as const;
