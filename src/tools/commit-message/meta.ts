import type { ToolMeta } from '../types';
import { CODE_MODELS } from '../../lib/llm-models';

const meta: ToolMeta = {
  slug: 'commit-message',
  name: 'Commit message writer',
  title: 'Write a commit message from a diff, without uploading your code',
  blurb: 'Paste a git diff, get a clear commit message.',
  description: 'Paste the output of git diff and get a concise commit message in Conventional Commits or plain style, written by a code model in your browser.',
  intro:
    'Run git diff --staged, paste the output, and a code model reads the change and writes a subject line and a short body explaining why. Choose Conventional Commits (feat:, fix:…) or plain English. Your unreleased code stays on your machine.',
  category: 'dev',
  keywords: ['git commit', 'commit message generator', 'conventional commits', 'git diff', 'changelog', 'pull request description'],
  icon: 'commit',
  gpu: 'required',
  models: CODE_MODELS,
  howItWorks: ['Download Qwen2.5 Coder once; the other developer tools share it.', 'Paste a diff (git diff --staged | pbcopy on macOS).', 'Copy the message into git commit.'],
  faq: [
    { q: 'How big a diff can it read?', a: 'A few hundred changed lines. For bigger changes, paste the most important files or split the commit.' },
    { q: 'Is my code uploaded?', a: 'No. The model runs on your GPU in this tab.' },
  ],
  order: 33,
  isNew: true,
  preview: 'commit',
};
export default meta;
