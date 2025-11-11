export type LanguageId = 'javascript';
export type TraceAction = 'compare' | 'swap' | 'assign' | 'loop' | 'call' | 'return' | 'log' | 'pointer';
export type VariableState = {
    name: string;
    value: unknown;
    highlight?: boolean;
};
export type ArrayState = {
    id: string;
    label: string;
    values: unknown[];
    highlightIndices?: number[];
    pointerMap?: Record<string, number>;
};
export type TraceStep = {
    id: string;
    index: number;
    line: number;
    action: TraceAction;
    description?: string;
    variables: VariableState[];
    arrays: ArrayState[];
    timestamp: number;
};
export type ExecutionTrace = {
    id: string;
    algorithmName: string;
    language: LanguageId;
    steps: TraceStep[];
    durationMs: number;
    metadata?: Record<string, unknown>;
};
export type RunRequest = {
    code: string;
    language: LanguageId;
    input: string;
    sessionId?: string;
    title?: string;
};
export type RunResponse = ExecutionTrace & {
    sessionId: string | null;
    console?: string[];
};
export type ExplainRequest = {
    trace: ExecutionTrace;
    question?: string;
    focusStepIndex?: number;
};
export type ExplainResponse = {
    id: string;
    reasoning: string;
    highlights?: {
        stepIndex: number;
        summary: string;
    }[];
    suggestedQuestions?: string[];
};
//# sourceMappingURL=index.d.ts.map