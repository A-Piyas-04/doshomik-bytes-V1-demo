import type { PaperBrief } from './types';

/**
 * Student dropout prediction (Dermol and Skrbinjek, 2026) in five sections: the second brief (owner,
 * 14 Dec 2026), written to the same rules as InstructGPT's (one short line per point, for a
 * beginner). The owner supplied a draft extraction; every line was rechecked against the published
 * paper (Discover Education 5:655), and pages are the PDF's own. The paper states its research
 * questions (§2.4, p. 7); the three below are those, shortened. The sections follow the owner's
 * mobile references of 24 Dec 2026 (§47). The charts are drawn from numbers the paper prints. One
 * figure, the survival curves by citizenship, is the paper's own and must stay unchanged (CC
 * BY-NC-ND allows no adapted material). The paper's own inconsistencies are recorded in
 * docs/frontend-implementation-notes.md §39.
 */
export const studentdropoutBrief: PaperBrief = {
  paperId: 'f1f0684a-179a-4c49-9214-429e91782ca6',
  key: 'studentdropout',
  lang: 'en',
  checkedOn: '2026-12-14',
  checkedAgainst: 'Discover Education 5:655, published 28 May 2026',
  video: {
    status: 'coming',
    minutes: { min: 2, max: 3 },
    beats: ['Why universities spot dropouts too late', 'Four models race on sign-up data', 'Who drops out, and when'],
  },
  // Table 1, p. 10: 777 of 843 actual dropouts flagged (92.2%), in 10-fold cross-validation.
  takeaway: {
    figure: '9 in 10',
    text: 'dropouts were spotted using only **basic enrolment data**, in tests at one school.',
    source: { label: 'Table 1', page: 10 },
  },
  sections: [
    {
      key: 'problem',
      blocks: [
        // §1, p. 2 ("HEIs still struggle to detect at-risk students early"); basic data only: Abstract, p. 1.
        { kind: 'lead', text: 'Can existing student records help universities spot dropout risk early?' },
        {
          kind: 'questions',
          label: 'Three research questions',
          // §2.4, p. 7, the paper's own three, shortened.
          items: ['Can basic records predict dropout accurately?', 'Do the risk factors match earlier research?', 'Which student details predict dropout best?'],
        },
      ],
      sources: [{ label: '§2.4', page: 6, toPage: 7 }],
    },
    {
      key: 'data',
      blocks: [
        {
          kind: 'stat',
          // §3.2, p. 7; the institution: Acknowledgements, p. 20.
          value: '1,385',
          title: 'Bachelor’s students',
          text: '2 programmes · Slovenia',
          source: { title: 'ISSBS student information system', text: 'Business & economics · 2014/15–2024/25' },
        },
        {
          kind: 'split',
          label: 'Student outcomes',
          // Table 1, p. 10 (also §4.1). The shares are worked out from the counts: the paper's own
          // percentages in that table don't match them (§39).
          items: [
            { label: 'Dropout', value: 843 },
            { label: 'No dropout', value: 542 },
          ],
        },
        {
          kind: 'notes',
          label: 'What is recorded?',
          // §3.2–3.3, p. 7–8.
          items: [
            { term: 'Student background', text: 'age, gender, residence, citizenship, prior school, employment' },
            { term: 'Study details', text: 'programme, mode, observation years, dropout status' },
          ],
        },
        // Data availability, p. 20.
        { kind: 'notes', tone: 'accent', items: [{ term: 'Access', text: 'anonymised data, available from authors upon reasonable request.' }] },
      ],
      sources: [
        { label: '§3.2–3.3', page: 7, toPage: 8 },
        { label: 'Table 1', page: 10 },
        { label: 'Data availability', page: 20 },
      ],
    },
    {
      key: 'method',
      blocks: [
        {
          kind: 'fork',
          label: 'Proposed approach',
          // §3.4, p. 8–9.
          input: 'Student enrolment records',
          branches: [
            { title: 'WHO?', method: 'Random Forest', text: 'Predicts who may drop out.' },
            { title: 'WHEN?', method: 'Survival analysis', text: 'Examines risk over time.' },
          ],
          notes: [
            { term: 'Timing tools', text: 'Cox regression + Kaplan–Meier curves.' },
            { term: 'Feature importance', text: 'Shuffle one variable and measure the model’s performance loss.' },
          ],
        },
        {
          kind: 'testing',
          label: 'Testing procedure',
          title: '4 models compared',
          text: 'Random Forest, gradient boosting, neural network and logistic regression.',
          // §3.4, p. 8.
          folds: {
            title: '10-fold cross-validation',
            count: 10,
            caption: '9 groups train · 1 group tests',
            text: 'Rotate 10 times; tune within training folds. No external test institution.',
          },
          notes: [{ term: 'Evaluation', text: 'Accuracy, AUC, F1 and other metrics.' }],
        },
      ],
      sources: [
        { label: '§3.4', page: 8, toPage: 9 },
        { label: '§4.1–4.3', page: 10, toPage: 16 },
      ],
    },
    {
      key: 'results',
      // One card, three questions (the owner's reference of 24 Dec 2026).
      blocks: [
        {
          kind: 'bars',
          title: 'Which model predicted best?',
          max: 100,
          // §4, p. 9 (gradient boosting 0.733, neural network 0.691) and p. 10 (Random Forest 0.886,
          // logistic regression 0.618); Random Forest also in Table 3, p. 11.
          items: [
            { label: 'Random Forest', value: 88.6, emphasis: true },
            { label: 'Gradient boosting', value: 73.3 },
            { label: 'Neural network', value: 69.1 },
            { label: 'Logistic regression', value: 61.8 },
          ],
          // 88.6 − 73.3. AUC: Table 3, p. 11; it is not a percentage.
          gain: { value: '15.3 percentage points', text: 'better than the next-best model.', note: 'Reported accuracy · AUC 0.961 · Internal testing' },
        },
        {
          kind: 'top',
          title: 'What helped the model predict dropout?',
          text: 'The model relied most on two student details:',
          // §4.2, p. 13; Fig. 1.
          items: ['Where they lived', 'The school programme they completed before university'],
          note: 'They helped distinguish students who left from those who stayed, but were not proven causes.',
        },
        {
          kind: 'figure',
          title: 'Who tended to drop out earlier?',
          // Citizenship HR = 2.41, international against domestic; age HR = 0.95; gender HR = 1.30. §4.3, p. 13.
          value: '2.41×',
          text: 'Estimated dropout rate of **international students** relative to domestic students at a given time.',
          heading: 'How retention changed over time',
          image: 'studentdropout-survival-citizenship',
          alt: 'Kaplan–Meier survival curves by citizenship over ten observation years. The curve for foreign students falls faster than the one for domestic students throughout.',
          caption: 'The red line falls faster: fewer international students remained enrolled over time.',
          note: 'Younger students and male students also tended to leave earlier.',
        },
      ],
      sources: [
        { label: '§4–4.3', page: 9, toPage: 16 },
        { label: 'Table 3', page: 11 },
        { label: 'Fig. 1', page: 13 },
        { label: 'Fig. 5', page: 15 },
      ],
      credit: 'Original Fig. 5: Dermol & Skrbinjek (2026), CC BY-NC-ND 4.0, unmodified.',
    },
    {
      key: 'limits',
      blocks: [
        {
          kind: 'gaps',
          label: 'What’s missing → what comes next',
          // §5.4–5.5, p. 19; conclusion, p. 20.
          items: [
            { gap: 'One institution, two programmes', next: 'Test across other universities.' },
            { gap: 'No motivation, well-being or financial data', next: 'Include behavioural and psychological data.' },
            { gap: 'Prediction does not establish causes', next: 'Compare models and study students over time.' },
          ],
          note: 'Use predictions to offer support, not to label students.',
        },
      ],
      sources: [
        { label: '§5.4–5.5', page: 19 },
        { label: 'Conclusion', page: 20 },
      ],
    },
  ],
};
