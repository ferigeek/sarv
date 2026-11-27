import assert from 'node:assert/strict'
import { test } from 'node:test'

import { buildTopicChartData, topTopicTerms } from './topicData.js'

const topics = [
  { term: 'redis', score: 2.5, document_frequency: 8 },
  { term: 'python', score: 3.2, document_frequency: 5 },
  { term: 'docker', score: 1.4, document_frequency: 2 },
]

test('buildTopicChartData sorts topics by score and keeps document frequency', () => {
  assert.deepEqual(buildTopicChartData(topics), [
    { term: 'python', score: 3.2, document_frequency: 5 },
    { term: 'redis', score: 2.5, document_frequency: 8 },
    { term: 'docker', score: 1.4, document_frequency: 2 },
  ])
})

test('buildTopicChartData breaks ties alphabetically without mutating input', () => {
  const tied = [
    { term: 'beta', score: 1, document_frequency: 2 },
    { term: 'alpha', score: 1, document_frequency: 2 },
  ]

  assert.deepEqual(
    buildTopicChartData(tied).map((topic) => topic.term),
    ['alpha', 'beta'],
  )
  assert.deepEqual(
    tied.map((topic) => topic.term),
    ['beta', 'alpha'],
  )
})

test('buildTopicChartData handles empty and malformed data', () => {
  assert.deepEqual(buildTopicChartData(), [])
  assert.deepEqual(buildTopicChartData(null), [])
  assert.deepEqual(
    buildTopicChartData([
      null,
      { term: '', score: 1 },
      { term: 'missing', score: 'not-a-number' },
    ]),
    [],
  )
})

test('topTopicTerms limits the overview to the requested number', () => {
  assert.deepEqual(
    topTopicTerms(topics, 2).map((topic) => topic.term),
    ['python', 'redis'],
  )
})
