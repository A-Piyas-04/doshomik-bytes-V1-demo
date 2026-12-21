import type { PaperBrief } from './types';

/**
 * InstructGPT in five sections: the prototype brief (owner, 13 Dec 2026; rewritten the same day to
 * the owner's second review: one short line per point, for a beginner). Every number was checked
 * against the paper itself (arXiv 2203.02155 v1); pages are the PDF's own page numbers. The paper
 * states no formal research questions: the three below are its stated aims and its evaluations put
 * as questions (Abstract, §1, §4), recorded in docs/frontend-implementation-notes.md §27.1. The
 * paper's figures are not reproduced (the arXiv licence does not allow it): the chart and the
 * diagram are redrawn from the numbers the paper prints, each linking to its original page.
 */
export const instructgptBrief: PaperBrief = {
  paperId: '2de5fa5f-6c51-47df-87f2-8089c74dfdd1',
  key: 'instructgpt',
  lang: 'en',
  checkedOn: '2026-12-13',
  checkedAgainst: 'arXiv v1, 4 Mar 2022',
  video: {
    status: 'coming',
    minutes: { min: 1, max: 2 },
    beats: ['Why GPT-3 ignored what people asked', 'Three rounds of human teaching', 'What got better, and what didn’t'],
  },
  sections: [
    {
      key: 'problem',
      blocks: [
        {
          kind: 'text',
          label: 'Problem',
          // §1, p. 1–2; prior RLHF work by task: §2, p. 4; "a direct application of RLHF to … a broad distribution", p. 4.
          text: 'GPT-3 was trained to predict the next word, not to follow requests, so it often **ignored instructions** and **made up facts**. Human feedback had only been used on narrow tasks. **Key idea:** learn from people, across everyday requests.',
        },
        {
          kind: 'questions',
          label: 'Research questions',
          items: [
            'Can human feedback make GPT-3 follow people’s instructions?',
            'Does it make the model more truthful and less toxic?',
            'What does it cost on standard NLP benchmarks?',
          ],
        },
      ],
    },
    {
      key: 'method',
      blocks: [
        {
          kind: 'flow',
          // Figure 2, p. 3; prompt counts from Table 6, p. 33 (12,725 / 33,207 / 31,144).
          steps: [
            { title: 'People show good answers', text: 'GPT-3 learns by copying answers labellers wrote.', data: '≈13k prompts' },
            { title: 'People rank answers', text: 'A **reward model** learns which answers people prefer.', data: '≈33k prompts' },
            { title: 'The model practises', text: 'With **reinforcement learning**, GPT-3 chases a higher reward.', data: '≈31k prompts' },
          ],
          source: { label: 'Fig. 2', page: 3 },
        },
        {
          kind: 'text',
          label: 'Contribution',
          // "a direct application of RLHF to aligning language models on a broad distribution of language tasks", §2, p. 4.
          text: '**RLHF** (reinforcement learning from human feedback) on the wide mix of real user requests.',
        },
      ],
    },
    {
      key: 'data',
      blocks: [
        {
          kind: 'facts',
          items: [
            // §3.2, p. 6.
            { label: 'Data source', text: 'Real prompts sent to the **OpenAI API**, plus some by labellers' },
            // §3.4, p. 7; Appendix B.
            { label: 'Labellers', text: 'About **40** contractors, picked by a screening test' },
            // §3.5, p. 8.
            { label: 'Models', text: 'GPT-3 at **1.3B, 6B, 175B** parameters' },
            // §3.6, p. 9.
            { label: 'Baselines', text: 'GPT-3 alone, with examples, or tuned on FLAN or T0' },
            // §3.6, p. 9–10; held-out customers, p. 2.
            { label: 'Evaluation', text: 'Human ratings on prompts from **unseen customers**, plus truthfulness and toxicity tests' },
          ],
        },
        {
          kind: 'bars',
          title: 'Prompt types',
          max: 50,
          // Table 1, p. 6. The last bar sums Summarization 4.2, Classification 3.5, Other 3.5, Closed QA 2.6, Extract 1.9.
          items: [
            { label: 'Generation', value: 45.6, emphasis: true },
            { label: 'Open QA', value: 12.4 },
            { label: 'Brainstorming', value: 11.2 },
            { label: 'Chat', value: 8.4 },
            { label: 'Rewrite', value: 6.6 },
            { label: '5 other types', value: 15.7 },
          ],
          source: { label: 'Table 1', page: 6 },
        },
      ],
    },
    {
      key: 'results',
      blocks: [
        {
          kind: 'bars',
          title: 'People preferred InstructGPT',
          max: 100,
          reference: { value: 50, label: 'Tie' },
          // §4.1, p. 11 (85 ± 3, 71 ± 4) and p. 13 (FLAN 78 ± 4, T0 79 ± 4); all the 175B models.
          items: [
            { label: 'vs GPT-3', value: 85, plusMinus: 3, emphasis: true },
            { label: 'vs GPT-3 + T0', value: 79, plusMinus: 4, emphasis: true },
            { label: 'vs GPT-3 + FLAN', value: 78, plusMinus: 4, emphasis: true },
            { label: 'vs GPT-3 + examples', value: 71, plusMinus: 4, emphasis: true },
          ],
          source: { label: '§4.1', page: 11 },
        },
        {
          kind: 'findings',
          // All from §1, p. 3.
          items: [
            { value: '100×', text: 'A **1.3B** InstructGPT beat the **175B** GPT-3.' },
            { value: '÷2', text: 'Made-up facts cut by half: **41%\u00A0→\u00A021%**.' },
            { value: '≈25%', text: 'Less toxic, but only when asked to be respectful.' },
            { value: 'Tax', text: 'Some benchmark scores dropped: the **alignment tax**.' },
          ],
        },
      ],
    },
    {
      key: 'limits',
      blocks: [
        {
          kind: 'points',
          role: 'limitations',
          label: 'Limitations',
          // §5.3, p. 19.
          items: [
            'Shaped by about **40 labellers**, mostly English speakers.',
            'Still makes up facts, and can be toxic or biased.',
            'Its greatest limitation: it **follows harmful instructions** too.',
          ],
          source: { label: '§5.3', page: 19 },
        },
        {
          kind: 'points',
          role: 'future',
          label: 'Future work',
          // §5.4, p. 19–20.
          items: ['Hunt for the worst failures and train on them.', 'Teach models to refuse harmful requests.', 'Remove the alignment tax completely.'],
          source: { label: '§5.4', page: 19 },
        },
      ],
    },
  ],
};
