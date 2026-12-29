# Finding the sentence that matters

27 December 2026 · [Inspect four recorded results](https://sudharsan-m-16.github.io/mudichachu/#paperwork) · [Executable comparison](source_lookup.mjs) · [Fictional sources](source-transfer.json) · [Returned positions and timings](../site/search-study.mjs)

A question about a sister picking up a certificate may never mention a “nominee”. A student asking in Tamil about repayment may have an English notice. The task is to find the line worth reading, including its qualifications. The app leaves the original lines in order. It does not generate an answer, decide eligibility or change a task.

## What was measured

Each question has one preselected line or an explicit expectation of no match. Count the top line only. All examples are fictional. Data and results are small enough to inspect in full.

| Local development set | Expected line first, out of 17 | Correctly empty, out of 4 |
|---|---:|---:|
| Shared terms after simple stop word removal | 8 | 4 |
| First version with concept groups | 17 | 3 |
| Revised groups and question-word handling | 17 | 4 |

The first matcher pointed a parking question to a certificate counter on the strength of “where”. The revised matcher requires a more specific topic in that situation. All 21 [development questions](source-cases.json) were available during development. This measures regression on those examples.

## Four additional questions

The [four paraphrases](source-transfer.json) were frozen before the live comparison. Each had three English lines and one expected match. The local matcher was held fixed. The first result of the four counted even when lexical overlap was incidental. An optional [EmbeddingGemma 2](https://docs.sarvam.ai/api/token-factory/models/embeddinggemma-2) request compared the same question and three lines in one batch per case.

| Topic · question language | Expected line | Local | Live first attempt | Input tokens | Provider / request ms |
|---|---:|---:|---:|---:|---:|
| Substitute collector · English | 2 | 2 | 2 | 75 | 470 / 476 |
| Reimbursement timing · Tamil | 3 | – | 3 | 76 | 98 / 104 |
| Returned paperwork · English | 1 | – | 1 | 70 | 123 / 129 |
| Phone photo · Hindi | 2 | – | 2 | 69 | 66 / 72 |

**Observed** · Local 1/4, Token Factory 4/4. Four HTTP 200 responses, 290 input tokens total, zero output tokens and no retries. The first case includes a common word shared between the question and line. There were no unanswerable questions in the live set. Neither multilingual comprehension nor statistical generalization was measured. Similarity can surface a plausible but irrelevant line. Treat each result as a starting point for reading.

The [server](../app/source_search.py) received each question through the real FastAPI task flow using an isolated test client, temporary SQLite store, explicit review and approval. The provider requests were real. Measured request time includes the local call and response checks. Each pre-search task matched the saved task afterwards. The [browser exercise](../tests/browser-source.js) used a fake transport for the network branch. The public page replays the returned positions and adds manually written reading notes.

## How to inspect it without spending credits

### Current replay

The [local matcher](../web/core/source-find.mjs) still finds the expected line on 17/17 development questions and withholds all four unrelated ones. Here is the full history of the separate four paraphrases.

| Measurement | Expected line first | What changed |
|---|---:|---|
| Original word search | 1/4 | One shared word produced an incidental match |
| Recorded Token Factory pilot | 4/4 | Four live requests, 290 input tokens |
| Local v1.0.4 | 0/4 | Tighter actor checks removed the incidental match. All four questions produced no suggestion |
| Current local regression | 4/4 | Rules recognize proxy pickup, refund timing, reasons for a return and electronic images while checking named relatives, documents and services |

These four examples were visible during the repair. The final result measures regression on known examples. It cannot establish parity with semantic retrieval. The [separate developer transfer set](report.md#search-and-reading-decisions) includes nine questions that should have no highlight. No new embeddings were requested.

[Reveal a recorded match](https://sudharsan-m-16.github.io/mudichachu/#paperwork) to run local matching on the same three lines. All three remain readable. A blank result says nothing about whether the office allows a collection or owes money. [Additional checks](report.md#office-instructions) cover responsibility, service and deadline scope.

```sh
node eval/source_lookup.mjs
node --test tests/source-find.test.mjs
uv run --offline pytest -q tests/test_source_search.py
```

In [the sample](https://sudharsan-m-16.github.io/mudichachu/#pickup), save a pickup and open **Find a line in my paperwork**. Try *அசல்*, *signature venuma* or *Where do I park?*. Word search includes earlier replies with provenance. Check contradictory instructions with the office.

The optional comparison only considers the chosen current reviewed reply or an attached notice, with a separate short-lived preview and explicit consent. No unverified guest notes, task title, contacts or other records are added. A source may itself contain sensitive data. Use fictional material. [Pilot controls](../docs/PILOT.md) protect the separate cumulative allowance. No credit remains under this test authorization.
