# Topic Analysis

This report applies TF-IDF analysis to the text of posts stored in PostgreSQL, as required by the content-analysis stage.

## Corpus and method

- Snapshot: 30 November 2026
- Posts included: 569 non-deleted posts with non-empty text
- Range: trailing seven days
- Tokenization: lowercase Unicode words of at least two characters
- Stop words: English
- Vectorizer: scikit-learn `TfidfVectorizer`
- Ranking: sum of each term's per-post TF-IDF score
- Document frequency: number of posts containing the term

Each post is one document. The score favors terms that distinguish posts while document frequency shows how widespread a term is.

## Leading topics

| Rank | Term | Aggregate TF-IDF | Posts containing |
|---:|---|---:|---:|
| 1 | make | 42.66 | 60 |
| 2 | feed | 26.89 | 110 |
| 3 | testing | 26.89 | 110 |
| 4 | small | 26.33 | 102 |
| 5 | day | 25.58 | 119 |
| 6 | project | 25.36 | 96 |
| 7 | debugging | 20.91 | 64 |
| 8 | morning | 20.91 | 64 |
| 9 | recommendation | 20.91 | 64 |
| 10 | run | 20.91 | 64 |

```mermaid
xychart-beta
    title "Word frequency by document count"
    x-axis ["make", "feed", "testing", "small", "day", "project", "debugging", "morning", "recommendation", "run"]
    y-axis "Posts containing term" 0 --> 130
    bar [60, 110, 110, 102, 119, 96, 64, 64, 64, 64]
```

The service's deterministic summary for this corpus is:

> Dominant topics: make, feed, testing.

## Interpretation

The dominant terms reflect a software-project corpus: feeds, testing, debugging, projects, and recommendation. Terms such as `make`, `day`, `small`, and `run` are broad language rather than meaningful topics, which is a known limitation of unigram TF-IDF without stemming or lemmatization.

The repeated seed content also inflates document frequencies. This is a demonstration of the analysis pipeline, not a claim about real community interests.

## Limitations

- Unigram analysis cannot capture phrases such as “smart feed.”
- English stop-word removal does not make the method multilingual.
- Repeated synthetic posts bias term frequency.
- TF-IDF produces keywords rather than semantic topic clusters.
- The analysis excludes deleted and empty posts.
- The authenticated report can be cached in Redis for up to five minutes by default.

The dashboard's **Topics** page presents the same report interactively. The implementation and endpoint contract are documented in [Analytics](8-Analytics.md).
