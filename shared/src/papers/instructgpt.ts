import type { LibraryPaper } from './types';

export const instructgpt: LibraryPaper = {
  id: '2de5fa5f-6c51-47df-87f2-8089c74dfdd1',
  key: 'instructgpt',
  field: 'llms',
  title: 'Training language models to follow instructions with human feedback',
  authors:
    'Long Ouyang, Jeff Wu, Xu Jiang, Diogo Almeida, Carroll L. Wainwright, Pamela Mishkin, Chong Zhang, Sandhini Agarwal, Katarina Slama, Alex Ray, John Schulman, Jacob Hilton, Fraser Kelton, Luke Miller, Maddie Simens, Amanda Askell, Peter Welinder, Paul Christiano, Jan Leike, Ryan Lowe',
  year: 2022,
  venue: 'NeurIPS 2022',
  published_on: '2022-03-04',
  paper_url: 'https://arxiv.org/abs/2203.02155',
  pdf_url: 'https://arxiv.org/pdf/2203.02155',
  code_url: null,
  arxiv_id: '2203.02155',
  cards: {
    en: {
      key_idea: [
        'Fine-tune GPT-3 to do what people actually ask: first on answers written by people, then with reinforcement learning against a reward model trained on which answers people prefer (RLHF). The resulting InstructGPT follows instructions far better, even at a hundred times smaller size.',
      ],
      problem: [
        'Language models trained to predict the next word on internet text often ignore instructions, make up facts and produce toxic or unhelpful text: predicting the web is not the same as helping the user.',
      ],
      research_gap: [
        'Learning from human preferences had worked for summarisation and simple tasks, and instruction tuning on NLP datasets had helped. It had not been shown on a broad range of real user instructions, with large models, and measured for helpfulness, truthfulness and harm.',
      ],
      questions: [
        'Can fine-tuning with human feedback make a language model follow a wide range of user instructions?',
        'Does it make the model more truthful and less toxic, and what does it cost on standard NLP tasks?',
      ],
      contributions: [
        'A three-step recipe: supervised fine-tuning on demonstrations, a reward model trained on human rankings, and PPO optimisation against that reward.',
        'InstructGPT models from 1.3 to 175 billion parameters trained this way.',
        'Human evaluations on real API prompts showing that people prefer InstructGPT to GPT-3, even when it is much smaller.',
        'PPO-ptx, which mixes in pre-training updates to reduce the drop on public NLP benchmarks.',
      ],
      method: [
        'Collect prompts from the OpenAI API and from labellers, and have labellers write good responses.',
        'Fine-tune GPT-3 on these demonstrations (supervised fine-tuning).',
        'Have labellers rank several model outputs for each prompt, and train a reward model to predict their rankings.',
        'Optimise the fine-tuned model against the reward model with the PPO reinforcement learning algorithm, with a penalty for drifting too far from the supervised model.',
        'Mix pre-training gradients into the PPO updates (PPO-ptx) to keep performance on public NLP datasets.',
      ],
      data: [
        'About 13,000 prompts with labeller demonstrations, 33,000 prompts with ranked outputs for the reward model, and 31,000 prompts for PPO, mostly from real API use. The models were also tested on TruthfulQA, RealToxicityPrompts and public NLP datasets.',
      ],
      findings: [
        'Labellers preferred outputs of the 1.3-billion-parameter InstructGPT to those of the 175-billion-parameter GPT-3. The 175-billion InstructGPT was preferred to GPT-3 85% of the time, gave truthful answers about twice as often on TruthfulQA and produced about 25% fewer toxic outputs when asked to be respectful.',
      ],
      evaluation: [
        'Human preference ratings on held-out API prompts from labellers who did not write the training data, plus automatic benchmarks for truthfulness, toxicity, bias and standard NLP tasks.',
      ],
      limitations: [
        'The model is aligned to the preferences of a small group of labellers and researchers, not of everyone it serves. It still makes simple mistakes, can be made to produce harmful text when instructed to, and showed no improvement on bias benchmarks.',
      ],
      applications: [
        'The recipe behind ChatGPT and most instruction-following chat assistants.',
        'Reward models and preference data are now a standard step in training language models.',
        'Making smaller models useful enough to deploy at lower cost.',
      ],
    },
  },
  figures: [
    {
      label: 'Figure 2',
      page: null,
      sections: ['key_idea', 'method'],
      caption: { en: 'The three steps of the method: supervised fine-tuning, reward model training and reinforcement learning with PPO.' },
      explanation: {
        en: 'Step 1: a labeller writes the desired answer to a prompt and GPT-3 is fine-tuned on it. Step 2: the model writes several answers, a labeller ranks them, and a reward model learns to predict the ranking. Step 3: the model writes answers to new prompts, the reward model scores them, and PPO updates the model to earn higher scores.',
      },
    },
    {
      label: 'Table 1',
      page: null,
      sections: ['data'],
      caption: { en: 'What the prompts in the API dataset ask for.' },
      explanation: {
        en: 'Open-ended generation is the largest share, about 46%, followed by open questions, brainstorming, chat, rewriting, summarisation, classification and extraction. These are real uses of the API, not academic benchmarks, which is what the model was trained and judged on.',
      },
    },
    {
      label: 'Figure 1',
      page: null,
      sections: ['findings'],
      caption: { en: 'Human evaluations of the models on prompts from the API.' },
      explanation: {
        en: 'Each line is a training method and the horizontal axis is model size. The vertical axis is how often labellers preferred that model\'s output to the 175-billion supervised model. The PPO models sit far above GPT-3 at every size; even the smallest beats the largest GPT-3.',
      },
    },
  ],
};
