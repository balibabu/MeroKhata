import type { StepStatus } from '@/services/ai/agent';

export interface ToolStepView {
  id: string;
  label: string;
  status: StepStatus;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  steps: ToolStepView[];
  error: string | null;
  pending: boolean;
}
