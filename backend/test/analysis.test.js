const test = require('node:test')
const assert = require('node:assert/strict')
const analysisModule = require('../src/routes/analysis')

const {
  DEFAULT_GEMINI_MODELS,
  buildGeminiModelCandidates,
  isRetryableGeminiError,
  fetchGeminiAnalysisWithFallback,
  buildFallbackAnalysis,
  normalizeAnalysis,
  getSquadCompletionPenalty,
  stripInternalAnalysisFields,
} = analysisModule

test('DEFAULT_GEMINI_MODELS starts with newer Gemini models', () => {
  assert.equal(DEFAULT_GEMINI_MODELS[0], 'gemini-3.8-flash')
  assert.ok(DEFAULT_GEMINI_MODELS.includes('gemini-3.5-flash-lite'))
  assert.ok(DEFAULT_GEMINI_MODELS.includes('gemini-3.1-pro-preview'))
  assert.ok(DEFAULT_GEMINI_MODELS.includes('gemini-2.5-flash-lite'))
})

test('buildGeminiModelCandidates merges primary, GEMINI_MODELS csv, and defaults without duplicates', () => {
  const list = buildGeminiModelCandidates(
    'gemini-3.5-flash-lite',
    'gemini-3.8-flash, gemini-3.5-flash-lite, custom-gemini-model'
  )
  assert.equal(list[0], 'gemini-3.5-flash-lite')
  assert.equal(list[1], 'gemini-3.8-flash')
  assert.equal(list[2], 'custom-gemini-model')
  assert.equal(new Set(list).size, list.length)
})

test('isRetryableGeminiError retries 404, 429, 503 and stops on 401/403', () => {
  assert.equal(isRetryableGeminiError(new Error('Gemini request failed (404): model not found')), true)
  assert.equal(isRetryableGeminiError(new Error('Gemini request failed (429): RESOURCE_EXHAUSTED')), true)
  assert.equal(isRetryableGeminiError(new Error('Gemini request failed (503): Service unavailable')), true)
  assert.equal(isRetryableGeminiError(new Error('Gemini request failed (403): PERMISSION_DENIED')), false)
  assert.equal(isRetryableGeminiError(new Error('Gemini request failed (400): API key not valid')), false)
})

test('fetchGeminiAnalysisWithFallback falls through 404, 429, and 503 until a model succeeds', async () => {
  const attempted = []
  const result = await fetchGeminiAnalysisWithFallback({
    apiKey: 'test-key',
    model: 'gemini-3.8-flash',
    models: 'gemini-3.5-flash-lite,gemini-3.1-pro-preview,gemini-2.5-flash-lite',
    systemPrompt: 'sys',
    userPrompt: 'usr',
    fetchFn: async ({ model }) => {
      attempted.push(model)
      if (model === 'gemini-3.8-flash') throw new Error('Gemini request failed (429): quota exceeded')
      if (model === 'gemini-3.5-flash-lite') throw new Error('Gemini request failed (503): overloaded')
      if (model === 'gemini-3.1-pro-preview') throw new Error('Gemini request failed (404): not found')
      return '{"ok":true}'
    },
  })

  assert.deepEqual(attempted, [
    'gemini-3.8-flash',
    'gemini-3.5-flash-lite',
    'gemini-3.1-pro-preview',
    'gemini-2.5-flash-lite',
  ])
  assert.equal(result.model, 'gemini-2.5-flash-lite')
  assert.equal(result.content, '{"ok":true}')
})

test('fetchGeminiAnalysisWithFallback stops immediately on invalid API key (403)', async () => {
  const attempted = []
  await assert.rejects(
    () =>
      fetchGeminiAnalysisWithFallback({
        apiKey: 'bad-key',
        model: 'gemini-3.8-flash',
        systemPrompt: 'sys',
        userPrompt: 'usr',
        fetchFn: async ({ model }) => {
          attempted.push(model)
          throw new Error('Gemini request failed (403): API key not valid')
        },
      }),
    /403/
  )
  assert.deepEqual(attempted, ['gemini-3.8-flash'])
})

test('normalizeAnalysis applies incomplete squad-size penalty exactly once and strips raw score', () => {
  const room = {
    sport: 'ipl',
    purse_lakhs: 12000,
    squad_limit: 20,
    max_overseas: 8,
  }
  const squads = [
    {
      team_name: 'RCB',
      owner: 'Alice',
      purse_spent: 10000,
      purse_remaining: 2000,
      overseas_count: 5,
      squad_count: 16, // missing 4 -> penalty 10
      players: [
        {
          name: 'Virat Kohli',
          role: 'batsman',
          is_capped: true,
          is_overseas: false,
          price_paid: 1500,
          performance: { recent_score: 75, current_score: 72, trend_score: 0 },
        },
      ],
    },
  ]

  const fallback = buildFallbackAnalysis(room, squads)
  const fbTeam = fallback.ranked_teams[0]
  const penalty = getSquadCompletionPenalty(16, 20).penalty
  assert.equal(penalty, 10)
  assert.equal(typeof fbTeam.raw_overall_score, 'number')

  const normalized = normalizeAnalysis(
    {
      ranked_teams: [
        {
          team_name: 'RCB',
          owner: 'Alice',
          overall_score: 80,
          strengths: ['Strong top order'],
          weaknesses: [],
          best_xi: ['Virat Kohli'],
          analysis: 'Solid core led by Virat Kohli.',
        },
      ],
    },
    squads,
    fallback,
    room
  )

  const expected = Math.max(1, Math.min(100, Math.round(80 * 0.65 + fbTeam.raw_overall_score * 0.35) - penalty))
  assert.equal(normalized.ranked_teams[0].overall_score, expected)

  const clean = stripInternalAnalysisFields(normalized)
  assert.equal('raw_overall_score' in clean.ranked_teams[0], false)
})
