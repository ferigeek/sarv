export function buildTopicChartData(topics = []) {
  if (!Array.isArray(topics)) return []

  return topics
    .filter(
      (topic) =>
        topic &&
        typeof topic.term === 'string' &&
        topic.term.trim().length > 0 &&
        Number.isFinite(Number(topic.score)),
    )
    .map((topic) => ({
      term: topic.term,
      score: Number(topic.score),
      document_frequency: Number(topic.document_frequency) || 0,
    }))
    .sort((first, second) => {
      if (second.score !== first.score) return second.score - first.score
      return first.term.localeCompare(second.term)
    })
}

export function topTopicTerms(topics = [], limit = 5) {
  return buildTopicChartData(topics).slice(0, limit)
}
