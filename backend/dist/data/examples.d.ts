import type { ExecutionTrace } from '../types';
export type ExampleSummary = {
    id: string;
    title: string;
    difficulty: 'beginner' | 'intermediate' | 'advanced';
    description: string;
    categories: string[];
    code: string;
    input: string;
    algorithmName: string;
};
type ExampleBundle = ExampleSummary & {
    trace: ExecutionTrace;
};
export declare const exampleCatalog: ExampleBundle[];
export declare function listExamples(): ExampleSummary[];
export declare function getExampleTrace(id: string): ExecutionTrace | null;
export {};
//# sourceMappingURL=examples.d.ts.map