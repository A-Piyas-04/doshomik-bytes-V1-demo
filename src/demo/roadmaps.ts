import type { PaperCard, Roadmap } from '@/api/types';
import { nowIso, S } from './db';
import { found } from './errors';
import { paperCard } from './views';

// The demo's sample roadmaps (21 Dec 2026): six papers in reading order for each of the five
// fields, so the Roadmaps pane shows what a full roadmap looks like. The two papers in the demo's
// library (InstructGPT, the student-dropout paper) are steps of their fields and open their paper
// page. Every other step is a real, well-known paper that is not in the library: it carries its
// official page (arXiv, the journal or the proceedings) and opens there, outside the app.
// These replace the captured roadmaps, which held only InstructGPT.

const INSTRUCTGPT = '2de5fa5f-6c51-47df-87f2-8089c74dfdd1';
const STUDENT_DROPOUT = 'f1f0684a-179a-4c49-9214-429e91782ca6';

interface OutsidePaper {
  key: string;
  title: string;
  authors: string;
  year: number;
  venue: string;
  url: string;
}

type SampleStep = { paper_id: string } | OutsidePaper;

const SAMPLE_ROADMAPS: Record<string, SampleStep[]> = {
  'ml-fundamentals': [
    {
      key: 'useful-things-ml',
      title: 'A few useful things to know about machine learning',
      authors: 'Pedro Domingos',
      year: 2012,
      venue: 'CACM 2012',
      url: 'https://homes.cs.washington.edu/~pedrod/papers/cacm12.pdf',
    },
    {
      key: 'random-forests',
      title: 'Random Forests',
      authors: 'Leo Breiman',
      year: 2001,
      venue: 'Machine Learning 2001',
      url: 'https://link.springer.com/article/10.1023/A:1010933404324',
    },
    { paper_id: STUDENT_DROPOUT },
    {
      key: 'xgboost',
      title: 'XGBoost: A Scalable Tree Boosting System',
      authors: 'Tianqi Chen, Carlos Guestrin',
      year: 2016,
      venue: 'KDD 2016',
      url: 'https://arxiv.org/abs/1603.02754',
    },
    {
      key: 'adam',
      title: 'Adam: A Method for Stochastic Optimization',
      authors: 'Diederik P. Kingma, Jimmy Ba',
      year: 2015,
      venue: 'ICLR 2015',
      url: 'https://arxiv.org/abs/1412.6980',
    },
    {
      key: 'rethinking-generalization',
      title: 'Understanding deep learning requires rethinking generalization',
      authors: 'Chiyuan Zhang, Samy Bengio, Moritz Hardt, Benjamin Recht, Oriol Vinyals',
      year: 2017,
      venue: 'ICLR 2017',
      url: 'https://arxiv.org/abs/1611.03530',
    },
  ],
  'deep-learning': [
    {
      key: 'deep-learning-review',
      title: 'Deep learning',
      authors: 'Yann LeCun, Yoshua Bengio, Geoffrey Hinton',
      year: 2015,
      venue: 'Nature 2015',
      url: 'https://www.nature.com/articles/nature14539',
    },
    {
      key: 'backprop',
      title: 'Learning representations by back-propagating errors',
      authors: 'David E. Rumelhart, Geoffrey E. Hinton, Ronald J. Williams',
      year: 1986,
      venue: 'Nature 1986',
      url: 'https://www.nature.com/articles/323533a0',
    },
    {
      key: 'glorot-init',
      title: 'Understanding the difficulty of training deep feedforward neural networks',
      authors: 'Xavier Glorot, Yoshua Bengio',
      year: 2010,
      venue: 'AISTATS 2010',
      url: 'https://proceedings.mlr.press/v9/glorot10a.html',
    },
    {
      key: 'dropout',
      title: 'Dropout: A Simple Way to Prevent Neural Networks from Overfitting',
      authors: 'Nitish Srivastava, Geoffrey Hinton, Alex Krizhevsky, Ilya Sutskever, Ruslan Salakhutdinov',
      year: 2014,
      venue: 'JMLR 2014',
      url: 'https://jmlr.org/papers/v15/srivastava14a.html',
    },
    {
      key: 'batch-norm',
      title: 'Batch Normalization: Accelerating Deep Network Training by Reducing Internal Covariate Shift',
      authors: 'Sergey Ioffe, Christian Szegedy',
      year: 2015,
      venue: 'ICML 2015',
      url: 'https://arxiv.org/abs/1502.03167',
    },
    {
      key: 'layer-norm',
      title: 'Layer Normalization',
      authors: 'Jimmy Lei Ba, Jamie Ryan Kiros, Geoffrey E. Hinton',
      year: 2016,
      venue: 'arXiv 2016',
      url: 'https://arxiv.org/abs/1607.06450',
    },
  ],
  'computer-vision': [
    {
      key: 'lenet',
      title: 'Gradient-based learning applied to document recognition',
      authors: 'Yann LeCun, Léon Bottou, Yoshua Bengio, Patrick Haffner',
      year: 1998,
      venue: 'Proc. IEEE 1998',
      url: 'https://ieeexplore.ieee.org/document/726791',
    },
    {
      key: 'alexnet',
      title: 'ImageNet Classification with Deep Convolutional Neural Networks',
      authors: 'Alex Krizhevsky, Ilya Sutskever, Geoffrey E. Hinton',
      year: 2012,
      venue: 'NeurIPS 2012',
      url: 'https://proceedings.neurips.cc/paper/2012/hash/c399862d3b9d6b76c8436e924a68c45b-Abstract.html',
    },
    {
      key: 'vgg',
      title: 'Very Deep Convolutional Networks for Large-Scale Image Recognition',
      authors: 'Karen Simonyan, Andrew Zisserman',
      year: 2015,
      venue: 'ICLR 2015',
      url: 'https://arxiv.org/abs/1409.1556',
    },
    {
      key: 'resnet',
      title: 'Deep Residual Learning for Image Recognition',
      authors: 'Kaiming He, Xiangyu Zhang, Shaoqing Ren, Jian Sun',
      year: 2016,
      venue: 'CVPR 2016',
      url: 'https://arxiv.org/abs/1512.03385',
    },
    {
      key: 'u-net',
      title: 'U-Net: Convolutional Networks for Biomedical Image Segmentation',
      authors: 'Olaf Ronneberger, Philipp Fischer, Thomas Brox',
      year: 2015,
      venue: 'MICCAI 2015',
      url: 'https://arxiv.org/abs/1505.04597',
    },
    {
      key: 'yolo',
      title: 'You Only Look Once: Unified, Real-Time Object Detection',
      authors: 'Joseph Redmon, Santosh Divvala, Ross Girshick, Ali Farhadi',
      year: 2016,
      venue: 'CVPR 2016',
      url: 'https://arxiv.org/abs/1506.02640',
    },
  ],
  transformers: [
    {
      key: 'bahdanau-attention',
      title: 'Neural Machine Translation by Jointly Learning to Align and Translate',
      authors: 'Dzmitry Bahdanau, Kyunghyun Cho, Yoshua Bengio',
      year: 2015,
      venue: 'ICLR 2015',
      url: 'https://arxiv.org/abs/1409.0473',
    },
    {
      key: 'attention-is-all-you-need',
      title: 'Attention Is All You Need',
      authors: 'Ashish Vaswani, Noam Shazeer, Niki Parmar, Jakob Uszkoreit, Llion Jones, Aidan N. Gomez, Łukasz Kaiser, Illia Polosukhin',
      year: 2017,
      venue: 'NeurIPS 2017',
      url: 'https://arxiv.org/abs/1706.03762',
    },
    {
      key: 'bert',
      title: 'BERT: Pre-training of Deep Bidirectional Transformers for Language Understanding',
      authors: 'Jacob Devlin, Ming-Wei Chang, Kenton Lee, Kristina Toutanova',
      year: 2019,
      venue: 'NAACL 2019',
      url: 'https://arxiv.org/abs/1810.04805',
    },
    {
      key: 'vit',
      title: 'An Image is Worth 16x16 Words: Transformers for Image Recognition at Scale',
      authors: 'Alexey Dosovitskiy, Lucas Beyer, Alexander Kolesnikov, Dirk Weissenborn, Xiaohua Zhai, et al.',
      year: 2021,
      venue: 'ICLR 2021',
      url: 'https://arxiv.org/abs/2010.11929',
    },
    {
      key: 'roformer',
      title: 'RoFormer: Enhanced Transformer with Rotary Position Embedding',
      authors: 'Jianlin Su, Yu Lu, Shengfeng Pan, Ahmed Murtadha, Bo Wen, Yunfeng Liu',
      year: 2021,
      venue: 'arXiv 2021',
      url: 'https://arxiv.org/abs/2104.09864',
    },
    {
      key: 'flashattention',
      title: 'FlashAttention: Fast and Memory-Efficient Exact Attention with IO-Awareness',
      authors: 'Tri Dao, Daniel Y. Fu, Stefano Ermon, Atri Rudra, Christopher Ré',
      year: 2022,
      venue: 'NeurIPS 2022',
      url: 'https://arxiv.org/abs/2205.14135',
    },
  ],
  llms: [
    {
      key: 'gpt-3',
      title: 'Language Models are Few-Shot Learners',
      authors: 'Tom B. Brown, Benjamin Mann, Nick Ryder, Melanie Subbiah, Jared Kaplan, et al.',
      year: 2020,
      venue: 'NeurIPS 2020',
      url: 'https://arxiv.org/abs/2005.14165',
    },
    {
      key: 'scaling-laws',
      title: 'Scaling Laws for Neural Language Models',
      authors: 'Jared Kaplan, Sam McCandlish, Tom Henighan, Tom B. Brown, Benjamin Chess, et al.',
      year: 2020,
      venue: 'arXiv 2020',
      url: 'https://arxiv.org/abs/2001.08361',
    },
    { paper_id: INSTRUCTGPT },
    {
      key: 'lora',
      title: 'LoRA: Low-Rank Adaptation of Large Language Models',
      authors: 'Edward J. Hu, Yelong Shen, Phillip Wallis, Zeyuan Allen-Zhu, Yuanzhi Li, et al.',
      year: 2022,
      venue: 'ICLR 2022',
      url: 'https://arxiv.org/abs/2106.09685',
    },
    {
      key: 'chain-of-thought',
      title: 'Chain-of-Thought Prompting Elicits Reasoning in Large Language Models',
      authors: 'Jason Wei, Xuezhi Wang, Dale Schuurmans, Maarten Bosma, Brian Ichter, et al.',
      year: 2022,
      venue: 'NeurIPS 2022',
      url: 'https://arxiv.org/abs/2201.11903',
    },
    {
      key: 'rag',
      title: 'Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks',
      authors: 'Patrick Lewis, Ethan Perez, Aleksandra Piktus, Fabio Petroni, Vladimir Karpukhin, et al.',
      year: 2020,
      venue: 'NeurIPS 2020',
      url: 'https://arxiv.org/abs/2005.11401',
    },
  ],
};

/** A paper outside the library, as a list shows it: never saved or read in the demo. */
function outsideCard(paper: OutsidePaper, field: Roadmap['field']): PaperCard {
  return {
    id: `outside-${paper.key}`,
    title: paper.title,
    authors: paper.authors,
    year: paper.year,
    venue: paper.venue,
    created_at: nowIso(),
    field: { slug: field.slug, name: field.name },
    share_url: paper.url,
    question: { en: null, bn: null },
    tldr: null,
    citation_count: null,
    hf_upvotes: null,
    trend_rank: null,
    is_trending: false,
    is_new: false,
    saved_by_me: false,
    my_step: 0,
  };
}

/** GET /fields/:slug/roadmap: the sample roadmap, with the library's papers in the visitor's state. */
export function sampleRoadmap(slug: string): Roadmap {
  const { field } = found(S.roadmaps[slug], 'Field');
  const steps = (SAMPLE_ROADMAPS[slug] ?? [])
    .filter((s) => !('paper_id' in s) || S.paper_cards[s.paper_id])
    .map((s, i) => {
      const step = i + 1;
      if ('paper_id' in s) return { step, note: null, paper: paperCard(s.paper_id) };
      return { step, note: null, paper: outsideCard(s, field), external_url: s.url };
    });
  return { field, steps };
}
