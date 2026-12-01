import assert from 'node:assert/strict'
import { test } from 'node:test'
import { selectReportTopics } from '../src/lib/reportTopics.ts'

const theme = (title, ...urls) => ({ title, sources: urls.map(url => ({ url })) })
const marketDeepDive = {
  headline: 'New rules for robotics exports',
  sources: [
    { kind: 'original', url: 'https://news.example/robotics' },
    { kind: 'research', url: 'https://news.example/background' },
  ],
}

test('keeps the deep dive and adds two RSS themes about different coverage', () => {
  const reportTopicThemes = [
    theme('Robotics supply chains', 'https://www.news.example/robotics/?utm_source=pulse#top', 'https://news.example/robots'),
    theme('Data center demand', 'https://news.example/power', 'https://news.example/planning'),
    theme('Competition in AI chips', 'https://news.example/background', 'https://news.example/chips'),
    theme('Publisher revenue models', 'https://news.example/traffic', 'https://news.example/advertising'),
  ]
  assert.deepEqual(selectReportTopics({ marketDeepDive, reportTopicThemes }), [
    'New rules for robotics exports', 'Data center demand', 'Competition in AI chips',
  ])
})

test('deduplicates themes and requires two distinct articles with usable URLs', () => {
  const reportTopicThemes = [
    theme('  New  data rules! ', 'https://news.example/story?id=1', 'https://news.example/regulations'),
    theme('NEW DATA RULES', 'https://news.example/other', 'https://news.example/more'),
    theme('Data compliance costs', 'https://news.example/story?utm_medium=email&id=1', 'https://news.example/analysis'),
    theme('Cloud contract reviews', 'https://news.example/story?id=2', 'https://news.example/contracts'),
    theme('Chip exports change', 'https://news.example/chips', 'https://www.news.example/chips/?gclid=123'),
  ]
  assert.deepEqual(selectReportTopics({ marketDeepDive: null, reportTopicThemes }), [
    'New data rules!', 'Cloud contract reviews',
  ])
})

test('uses available themes only and leaves legacy snapshots with just their deep dive', () => {
  const reportTopicThemes = [theme('AI search trends', 'https://news.example/publishers', 'https://news.example/traffic')]
  assert.deepEqual(selectReportTopics({ marketDeepDive: null, reportTopicThemes }), ['AI search trends'])
  assert.deepEqual(selectReportTopics({ marketDeepDive, reportTopicThemes: [] }), [marketDeepDive.headline])
  assert.deepEqual(selectReportTopics({ marketDeepDive: null, reportTopicThemes: [] }), [])
})
