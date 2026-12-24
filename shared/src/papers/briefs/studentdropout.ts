import type { PaperBrief } from './types';

/**
 * Student dropout prediction (Dermol and Skrbinjek, 2026) in five sections: the second brief (owner,
 * 14 Dec 2026), written to the same rules as InstructGPT's (one short line per point, for a
 * beginner). The owner supplied a draft extraction; every line was rechecked against the published
 * paper (Discover Education 5:655), and pages are the PDF's own. The paper states its research
 * questions (§2.4, p. 7); the three below are those, shortened. The paper's figures are not
 * reproduced (CC BY-NC-ND allows no adapted material): both charts are drawn from numbers the paper
 * prints, each linking to its page. Decisions and the paper's own inconsistencies are recorded in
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
        {
          kind: 'text',
          label: 'Problem',
          // §1, p. 2 ("HEIs still struggle to detect at-risk students early"); data burden: §2.3, p. 6. Key idea: Abstract, p. 1.
          text: 'Universities struggle to spot students who will **drop out** in time to help. Most prediction models need rich data many universities can’t collect. **Key idea:** predict who leaves, and when, from basic **enrolment data**.',
        },
        {
          kind: 'questions',
          label: 'Research questions',
          // §2.4, p. 7, the paper's own three, shortened.
          items: [
            'How well can basic enrolment data predict who drops out?',
            'Do its risk factors match what earlier research found?',
            'Which enrolment details predict dropout best?',
          ],
        },
      ],
    },
    {
      key: 'method',
      blocks: [
        {
          kind: 'flow',
          // The four stages of §3.4, p. 8–9; 1,385 students and the 10-year frame: §3.1–3.2, p. 7.
          steps: [
            { title: 'Gather sign-up records', text: 'Basic details each student gave when they enrolled.', data: '1,385 students' },
            { title: 'Race four models', text: 'Each learns to spot dropouts; a **Random Forest** wins.', data: '4 models' },
            { title: 'Find what matters', text: 'Shuffle one detail at a time and watch accuracy fall.' },
            { title: 'Ask when, not just who', text: '**Survival analysis** tracks how risk changes over the years.', data: '10 years' },
          ],
          source: { label: '§3.4', page: 8 },
        },
        {
          kind: 'text',
          label: 'Contribution',
          // "novel in combining it with survival analysis and relying exclusively on basic enrolment data", Abstract, p. 1.
          text: 'A **Random Forest** paired with **survival analysis**, using only the data every university already has.',
        },
      ],
    },
    {
      key: 'data',
      blocks: [
        {
          kind: 'facts',
          items: [
            // §3.2, p. 7; the institution: Acknowledgements, p. 20.
            { label: 'Data source', text: 'Anonymised records from one Slovenian school’s information system' },
            // §3.2, p. 7; Abstract, p. 1.
            { label: 'Students', text: '**1,385** bachelor’s students in business and economics, 2014 to 2024' },
            // §3.4, p. 8–9.
            { label: 'Models', text: '**Random Forest**, plus Cox regression and Kaplan–Meier curves for timing' },
            // §3.4, p. 8.
            { label: 'Baselines', text: 'Logistic regression, gradient boosting and a neural network' },
            // §3.4, p. 8.
            { label: 'Evaluation', text: '**10-fold cross-validation**: every student is tested once, unseen' },
          ],
        },
        {
          kind: 'bars',
          title: 'Students in the data',
          max: 100,
          // Table 1, p. 10: 843 dropout and 542 non-dropout of 1,385 (also §4.1, p. 10). The shares are
          // computed from those counts (60.87%, 39.13%); the paper prints the counts, not the shares.
          items: [
            { label: 'Dropout', value: 60.9, emphasis: true },
            { label: 'No dropout', value: 39.1 },
          ],
          source: { label: 'Table 1', page: 10 },
        },
      ],
    },
    {
      key: 'results',
      blocks: [
        {
          kind: 'bars',
          title: 'Accuracy by model',
          meaning: 'The best model was right about **89 students in 100**.',
          note: 'Each student tested once, unseen. No data from other schools.',
          max: 100,
          // §4, p. 9 (gradient boosting 0.733, neural network 0.691) and p. 10 (Random Forest 0.886,
          // logistic regression 0.618); Random Forest also in Table 3, p. 11.
          items: [
            { label: 'Random Forest', value: 88.6, emphasis: true },
            { label: 'Gradient boosting', value: 73.3 },
            { label: 'Neural network', value: 69.1 },
            { label: 'Logistic regression', value: 61.8 },
          ],
          source: { label: '§4', page: 9 },
        },
        {
          kind: 'compare',
          title: 'Of 843 real dropouts',
          relation: 'versus',
          // Table 1, p. 10: 777 true positives and 66 false negatives; 42 of the 542 who stayed flagged.
          items: [
            { label: 'Spotted', value: 777, display: '777', emphasis: true },
            { label: 'Missed', value: 66, display: '66' },
          ],
          text: 'It also wrongly flagged **42** of the 542 who didn’t drop out.',
          source: { label: 'Table 1', page: 10 },
        },
        {
          kind: 'compare',
          title: 'Dropout risk by citizenship',
          relation: 'versus',
          // Citizenship HR = 2.41, international against domestic, §4.3, p. 13.
          items: [
            { label: 'Domestic', value: 1, display: '1×' },
            { label: 'International', value: 2.41, display: '2.41×', emphasis: true },
          ],
          text: 'International students had over **double** the risk of dropping out.',
          source: { label: '§4.3', page: 13 },
        },
        {
          kind: 'findings',
          items: [
            // §4.2, p. 13; Fig. 1.
            { value: 'Top 2', text: 'Strongest signals: where students live and their **school track**.' },
            // Age HR = 0.95, "5% lesser probability" per year, §4.3, p. 13.
            { value: '−5%', text: 'Lower dropout risk for each extra **year of age**.' },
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
          // §5.5, p. 19; the AUC caution also §3.4, p. 8 and §5.1, p. 16.
          items: [
            'One school and **two programmes**: results may not carry over.',
            'Enrolment data miss motivation, well-being, family and money.',
            'A Random Forest is hard to explain, and the two methods disagreed.',
          ],
          source: { label: '§5.5', page: 19 },
        },
        {
          kind: 'points',
          role: 'future',
          label: 'Future work',
          // §5.5, p. 19.
          items: [
            'Test the models on data from **other universities**.',
            'Add behavioural and psychological details, like motivation.',
            'Try other tree ensembles, such as XGBoost or CatBoost.',
          ],
          source: { label: '§5.5', page: 19 },
        },
      ],
    },
  ],
};
