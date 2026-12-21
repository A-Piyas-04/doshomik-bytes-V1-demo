import type { LibraryPaper } from './types';

/**
 * Added 14 Dec 2026 as the second paper with a brief (briefs/studentdropout.ts). Every number was
 * checked against the published version (Discover Education 5:655, CC BY-NC-ND 4.0); figure pages
 * are the PDF's own page numbers.
 */
export const studentdropout: LibraryPaper = {
  id: 'f1f0684a-179a-4c49-9214-429e91782ca6',
  key: 'studentdropout',
  field: 'ml-fundamentals',
  title: 'Predicting student dropout in higher education using Random Forest and survival analysis',
  authors: 'Valerij Dermol, Vesna Skrbinjek',
  year: 2026,
  venue: 'Discover Education 2026',
  published_on: '2026-05-28',
  paper_url: 'https://doi.org/10.1007/s44217-026-01710-8',
  pdf_url: 'https://link.springer.com/content/pdf/10.1007/s44217-026-01710-8.pdf',
  code_url: null,
  arxiv_id: null,
  cards: {
    en: {
      key_idea: [
        'Predict which bachelor’s students will drop out using only the basic details they give at enrolment. A Random Forest picks out who is at risk (AUC 0.961, accuracy 88.6%), and survival analysis adds when: younger and international students tend to drop out earlier.',
      ],
      problem: [
        'Universities still struggle to spot students at risk of dropping out early enough to help them. Most dropout models rely on rich behavioural, academic or long-term data that many institutions cannot collect, keep up or share.',
      ],
      research_gap: [
        'Random Forest had been used to predict dropout before, but not together with survival analysis, and not with only the basic enrolment data that every institution already holds.',
      ],
      questions: [
        'How accurately can machine learning predict student dropout from simple, readily available student data in a university’s information system?',
        'How far do the predictive factors found in this data match those identified in earlier research on dropout?',
        'Which variables in the information system matter most for predicting dropout?',
      ],
      contributions: [
        'A dropout model built only on basic enrolment data, which most universities already hold.',
        'A comparison of four algorithms, in which Random Forest clearly performed best.',
        'A ranking of the enrolment details that matter most, by permutation importance.',
        'A survival analysis (Cox regression and Kaplan–Meier curves) showing when different groups of students tend to drop out.',
      ],
      method: [
        'Export anonymised records of 1,385 bachelor’s students from the institution’s information system, 2014/15 to 2024/25.',
        'Train logistic regression, gradient boosting, a neural network and a Random Forest in Orange Data Mining, evaluated with stratified 10-fold cross-validation.',
        'Measure each feature’s importance by shuffling it and recording how much the AUC drops.',
        'Fit a Cox proportional hazards model and draw Kaplan–Meier curves to study when students drop out.',
      ],
      data: [
        'Anonymised enrolment records of 1,385 bachelor’s students in two business and economics programmes at one Slovenian institution, 2014/15 to 2024/25: 843 dropout and 542 non-dropout cases, with no missing values. The features are observation years, gender, study mode, age, place of residence, employment status, study programme, secondary school programme and citizenship.',
      ],
      findings: [
        'Random Forest performed best (AUC 0.961, accuracy 88.6%, F1 88.5%), ahead of gradient boosting (accuracy 73.3%), the neural network (69.1%) and logistic regression (61.8%). Place of residence and secondary school programme were the strongest predictors. In the survival analysis, international students had more than double the dropout hazard (HR 2.41), men a 30% higher one (HR 1.30), and each extra year of age lowered it by about 5% (HR 0.95).',
      ],
      evaluation: [
        'Stratified 10-fold cross-validation on the 1,385 students, with tuning inside the training folds, scored by AUC, accuracy, F1, precision, recall, MCC, specificity and log loss. There was no external test set, so the authors ask for the results to be read with caution.',
      ],
      limitations: [
        'One institution, two programmes and one cohort, so the model needs external validation before it is used elsewhere. Enrolment data leave out motivation, well-being, family background and finances. Random Forest is hard to interpret, and it disagreed with the survival analysis on citizenship. The authors also warn that students flagged as at risk must not be stigmatised.',
      ],
      applications: [
        'An early-warning list of at-risk students from the day they enrol, for mentoring, counselling and support.',
        'A low-cost model for institutions with little data infrastructure or strict privacy rules.',
        'Timing support for each group, such as international and younger students early in their studies.',
      ],
    },
  },
  figures: [
    {
      label: 'Figure 1',
      page: 13,
      sections: ['findings'],
      caption: { en: 'Permutation feature importance: how much the AUC drops when each variable is shuffled.' },
      explanation: {
        en: 'Place of residence and secondary school programme stand far above the rest: shuffling either one costs the Random Forest the most accuracy. Employment status, gender and age matter a little; study programme, study mode and citizenship hardly at all.',
      },
    },
    {
      label: 'Figure 2',
      page: 14,
      sections: ['findings'],
      caption: { en: 'Hazard ratios with 95% confidence intervals from the Cox regression.' },
      explanation: {
        en: 'A dot right of 1 means a higher dropout hazard than the reference group, left of 1 a lower one. Citizenship sits furthest right (about 2.4, international against domestic students), gender at 1.3 (men against women), and observation years furthest left (0.56): the longer a student stays, the lower the risk.',
      },
    },
    {
      label: 'Table 1',
      page: 10,
      sections: ['evaluation'],
      caption: { en: 'The Random Forest’s confusion matrix: predicted against actual dropout.' },
      explanation: {
        en: 'Of 843 students who dropped out, 777 were flagged and 66 missed; of 542 who did not, 500 were cleared and 42 flagged by mistake.',
      },
    },
    {
      label: 'Figure 5',
      page: 15,
      sections: ['findings'],
      caption: { en: 'Kaplan–Meier survival curves by citizenship.' },
      explanation: {
        en: 'Each curve is the share of students still enrolled over ten observation years. The curve for international students falls faster than the one for domestic students: they tend to leave earlier.',
      },
    },
  ],
};
