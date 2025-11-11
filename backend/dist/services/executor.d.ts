import type { ExecutionTrace, RunRequest } from '../types';
export type DryRunResult = {
    trace: ExecutionTrace;
    console: string[];
};
export declare function executeDryRun(payload: RunRequest & {
    algorithmName: string;
}): Promise<DryRunResult>;
//# sourceMappingURL=executor.d.ts.map