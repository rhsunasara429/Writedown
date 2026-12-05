export const STUDENT_AGENT_KEYS = [
  "study_coach",
  "research_scout",
  "slide_builder",
  "report_writer",
] as const;

export type StudentAgentKey = (typeof STUDENT_AGENT_KEYS)[number];

export interface TaskRemainingEstimate {
  label: string;
  unit: string;
  remaining: number;
}

export interface TaskCostEstimate {
  key: StudentAgentKey;
  label: string;
  estimatedCredits: number;
  minCredits: number;
  maxCredits: number;
}

export interface ActiveAgentCreditEstimate {
  agentId: string;
  agentKey: StudentAgentKey;
  agentLabel: string;
  taskLabel: string;
  estimatedCredits: number;
  minCredits: number;
  maxCredits: number;
  tasksRemaining: TaskRemainingEstimate;
}

export interface CreditBalanceResponse {
  credits: number;
  starterAllowance: number;
  tasksRemaining: Record<StudentAgentKey, TaskRemainingEstimate>;
  estimatedCosts: Record<StudentAgentKey, TaskCostEstimate>;
  agentCreationCost: {
    estimatedCredits: number;
    minCredits: number;
    maxCredits: number;
  };
  activeAgent: ActiveAgentCreditEstimate | null;
}

export type CreditOutcomeStatus =
  | "charged"
  | "not_charged"
  | "refunded"
  | "refund_pending";

export interface CreditOutcome {
  status: CreditOutcomeStatus;
  charged: number;
  refunded: number;
  balanceAfter: number | null;
  requiredCredits?: number;
  message: string;
}

export interface CreditErrorPayload {
  error: string;
  code?: string;
  credit?: CreditOutcome;
}
