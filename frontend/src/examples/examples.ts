import type { AlgorithmExample, ExecutionTrace, TraceStep } from '../types'

type ExampleBundle = {
  example: AlgorithmExample
  trace: ExecutionTrace
  signature: string
}

// Bubble Sort ------------------------------------------------

const bubbleSortCode = `function bubbleSort(arr) {
  const n = arr.length;
  for (let i = 0; i < n - 1; i++) {
    let swapped = false;
    for (let j = 0; j < n - i - 1; j++) {
      if (arr[j] > arr[j + 1]) {
        const temp = arr[j];
        arr[j] = arr[j + 1];
        arr[j + 1] = temp;
        swapped = true;
      }
    }
    if (!swapped) {
      break;
    }
  }
  return arr;
}

const input = [5, 1, 4, 2, 8];
const result = bubbleSort(input);
console.log(result);`

const bubbleSortTraceSteps: TraceStep[] = [
  {
    id: 'bubble-step-0',
    index: 0,
    line: 2,
    action: 'loop',
    description: 'Initialize outer loop with i = 0',
    variables: [
      { name: 'i', value: 0, highlight: true },
      { name: 'n', value: 5 },
      { name: 'swapped', value: null },
    ],
    arrays: [
      {
        id: 'arr',
        label: 'arr',
        values: [5, 1, 4, 2, 8],
        highlightIndices: [],
        pointerMap: { i: 0 },
      },
    ],
    timestamp: 0,
  },
  {
    id: 'bubble-step-1',
    index: 1,
    line: 5,
    action: 'loop',
    description: 'Inner loop start with j = 0',
    variables: [
      { name: 'i', value: 0 },
      { name: 'j', value: 0, highlight: true },
      { name: 'n', value: 5 },
      { name: 'swapped', value: false },
    ],
    arrays: [
      {
        id: 'arr',
        label: 'arr',
        values: [5, 1, 4, 2, 8],
        highlightIndices: [0, 1],
        pointerMap: { j: 0, 'j+1': 1 },
      },
    ],
    timestamp: 140,
  },
  {
    id: 'bubble-step-2',
    index: 2,
    line: 6,
    action: 'compare',
    description: 'Compare arr[0] (5) and arr[1] (1)',
    variables: [
      { name: 'i', value: 0 },
      { name: 'j', value: 0 },
      { name: 'left', value: 5 },
      { name: 'right', value: 1 },
    ],
    arrays: [
      {
        id: 'arr',
        label: 'arr',
        values: [5, 1, 4, 2, 8],
        highlightIndices: [0, 1],
        pointerMap: { j: 0, 'j+1': 1 },
      },
    ],
    timestamp: 260,
  },
  {
    id: 'bubble-step-3',
    index: 3,
    line: 7,
    action: 'swap',
    description: 'Swap arr[0] and arr[1]',
    variables: [
      { name: 'i', value: 0 },
      { name: 'j', value: 0 },
      { name: 'swapped', value: true, highlight: true },
    ],
    arrays: [
      {
        id: 'arr',
        label: 'arr',
        values: [1, 5, 4, 2, 8],
        highlightIndices: [0, 1],
        pointerMap: { j: 0, 'j+1': 1 },
      },
    ],
    timestamp: 370,
  },
  {
    id: 'bubble-step-4',
    index: 4,
    line: 5,
    action: 'loop',
    description: 'Inner loop continues with j = 1',
    variables: [
      { name: 'i', value: 0 },
      { name: 'j', value: 1, highlight: true },
      { name: 'n', value: 5 },
      { name: 'swapped', value: true },
    ],
    arrays: [
      {
        id: 'arr',
        label: 'arr',
        values: [1, 5, 4, 2, 8],
        highlightIndices: [1, 2],
        pointerMap: { j: 1, 'j+1': 2 },
      },
    ],
    timestamp: 520,
  },
]

const bubbleSortBundle: ExampleBundle = {
  signature: 'function bubbleSort',
  example: {
    id: 'bubble-sort',
    title: 'Bubble Sort',
    difficulty: 'beginner',
    description: 'Classic comparison-based sorting algorithm that repeatedly swaps adjacent elements if they are out of order.',
    categories: ['Sorting', 'Brute Force'],
    code: bubbleSortCode,
    input: '[5, 1, 4, 2, 8]',
    algorithmName: 'Bubble Sort',
  },
  trace: {
    algorithmName: 'Bubble Sort',
    language: 'javascript',
    steps: bubbleSortTraceSteps,
    durationMs: 1240,
    metadata: {
      complexity: 'O(n^2)',
      bestCase: 'Already sorted',
      worstCase: 'Reverse sorted',
    },
  },
}

// Two Sum ------------------------------------------------

const twoSumCode = `function twoSum(nums, target) {
  const complementIndex = new Map();
  for (let i = 0; i < nums.length; i++) {
    const complement = target - nums[i];
    if (complementIndex.has(complement)) {
      return [complementIndex.get(complement), i];
    }
    complementIndex.set(nums[i], i);
  }
  return [-1, -1];
}

const nums = [2, 7, 11, 15];
const target = 9;
console.log(twoSum(nums, target));`

const twoSumTraceSteps: TraceStep[] = [
  {
    id: 'two-sum-step-0',
    index: 0,
    line: 2,
    action: 'assign',
    description: 'Prepare hash map to store value -> index pairs.',
    variables: [
      { name: 'i', value: 0, highlight: true },
      { name: 'target', value: 9 },
      { name: 'value', value: 2 },
    ],
    arrays: [
      {
        id: 'nums',
        label: 'nums',
        values: [2, 7, 11, 15],
        highlightIndices: [0],
        pointerMap: { i: 0 },
      },
    ],
    timestamp: 0,
  },
  {
    id: 'two-sum-step-1',
    index: 1,
    line: 6,
    action: 'assign',
    description: 'Store nums[i] in the map for future complement lookup.',
    variables: [
      { name: 'i', value: 0 },
      { name: 'complement', value: 7 },
      { name: 'mapSize', value: 1 },
    ],
    arrays: [
      {
        id: 'nums',
        label: 'nums',
        values: [2, 7, 11, 15],
        highlightIndices: [0],
        pointerMap: { i: 0 },
      },
    ],
    timestamp: 160,
  },
  {
    id: 'two-sum-step-2',
    index: 2,
    line: 4,
    action: 'compare',
    description: 'Check if complement (2) exists in the map.',
    variables: [
      { name: 'i', value: 1, highlight: true },
      { name: 'value', value: 7 },
      { name: 'complement', value: 2 },
      { name: 'foundIndex', value: 0, highlight: true },
    ],
    arrays: [
      {
        id: 'nums',
        label: 'nums',
        values: [2, 7, 11, 15],
        highlightIndices: [0, 1],
        pointerMap: { i: 1, complement: 0 },
      },
    ],
    timestamp: 320,
  },
  {
    id: 'two-sum-step-3',
    index: 3,
    line: 5,
    action: 'return',
    description: 'Return the pair of indices that sum to target.',
    variables: [
      { name: 'result', value: [0, 1], highlight: true },
    ],
    arrays: [
      {
        id: 'nums',
        label: 'nums',
        values: [2, 7, 11, 15],
        highlightIndices: [0, 1],
        pointerMap: { i: 1 },
      },
    ],
    timestamp: 420,
  },
]

const twoSumBundle: ExampleBundle = {
  signature: 'function twoSum',
  example: {
    id: 'two-sum',
    title: 'Two Sum (Hash Map)',
    difficulty: 'beginner',
    description: 'Use a hash map to store complements and find the first pair summing to the target.',
    categories: ['Arrays', 'Hash Map'],
    code: twoSumCode,
    input: '[2, 7, 11, 15]',
    algorithmName: 'Two Sum',
  },
  trace: {
    algorithmName: 'Two Sum',
    language: 'javascript',
    steps: twoSumTraceSteps,
    durationMs: 540,
    metadata: {
      complexity: 'O(n)',
      space: 'O(n)',
    },
  },
}

// Merge Sort ------------------------------------------------

const mergeSortCode = `function mergeSort(arr) {
  if (arr.length <= 1) {
    return arr;
  }
  const mid = Math.floor(arr.length / 2);
  const left = mergeSort(arr.slice(0, mid));
  const right = mergeSort(arr.slice(mid));
  return merge(left, right);
}

function merge(left, right) {
  const result = [];
  let i = 0;
  let j = 0;
  while (i < left.length && j < right.length) {
    if (left[i] <= right[j]) {
      result.push(left[i++]);
    } else {
      result.push(right[j++]);
    }
  }
  return result.concat(left.slice(i)).concat(right.slice(j));
}

const input = [8, 3, 5, 1, 4, 2];
console.log(mergeSort(input));`

const mergeSortTraceSteps: TraceStep[] = [
  {
    id: 'merge-sort-step-0',
    index: 0,
    line: 2,
    action: 'call',
    description: 'Split array into left and right halves.',
    variables: [
      { name: 'mid', value: 3, highlight: true },
      { name: 'left', value: [8, 3, 5] },
      { name: 'right', value: [1, 4, 2] },
    ],
    arrays: [
      {
        id: 'arr',
        label: 'arr',
        values: [8, 3, 5, 1, 4, 2],
        highlightIndices: [0, 1, 2],
        pointerMap: { mid: 3 },
      },
    ],
    timestamp: 0,
  },
  {
    id: 'merge-sort-step-1',
    index: 1,
    line: 14,
    action: 'compare',
    description: 'Compare head elements of left and right during merge.',
    variables: [
      { name: 'left[i]', value: 3, highlight: true },
      { name: 'right[j]', value: 1, highlight: true },
      { name: 'result', value: [1] },
    ],
    arrays: [
      {
        id: 'left',
        label: 'left',
        values: [3, 5],
        highlightIndices: [0],
        pointerMap: { i: 0 },
      },
      {
        id: 'right',
        label: 'right',
        values: [1, 4, 2],
        highlightIndices: [0],
        pointerMap: { j: 0 },
      },
    ],
    timestamp: 260,
  },
  {
    id: 'merge-sort-step-2',
    index: 2,
    line: 22,
    action: 'return',
    description: 'Concatenate remaining elements and return sorted array.',
    variables: [
      { name: 'sorted', value: [1, 2, 3, 4, 5, 8], highlight: true },
    ],
    arrays: [
      {
        id: 'result',
        label: 'result',
        values: [1, 2, 3, 4, 5, 8],
        highlightIndices: [0, 1, 2, 3, 4, 5],
      },
    ],
    timestamp: 540,
  },
]

const mergeSortBundle: ExampleBundle = {
  signature: 'function mergeSort',
  example: {
    id: 'merge-sort',
    title: 'Merge Sort',
    difficulty: 'intermediate',
    description: 'Divide-and-conquer sorting algorithm that merges sorted subarrays.',
    categories: ['Sorting', 'Divide & Conquer'],
    code: mergeSortCode,
    input: '[8, 3, 5, 1, 4, 2]',
    algorithmName: 'Merge Sort',
  },
  trace: {
    algorithmName: 'Merge Sort',
    language: 'javascript',
    steps: mergeSortTraceSteps,
    durationMs: 960,
    metadata: {
      complexity: 'O(n log n)',
      space: 'O(n)',
    },
  },
}

// Sliding Window ------------------------------------------------

const slidingWindowCode = `function longestSubarrayWithinLimit(nums, limit) {
  let left = 0;
  let best = 0;
  const window = [];

  for (let right = 0; right < nums.length; right++) {
    window.push(nums[right]);

    while (Math.max(...window) - Math.min(...window) > limit) {
      window.shift();
      left++;
    }

    best = Math.max(best, right - left + 1);
  }
  return best;
}

const nums = [10, 1, 2, 4, 7, 2];
console.log(longestSubarrayWithinLimit(nums, 5));`

const slidingWindowTraceSteps: TraceStep[] = [
  {
    id: 'window-step-0',
    index: 0,
    line: 5,
    action: 'assign',
    description: 'Expand window to include nums[0] = 10.',
    variables: [
      { name: 'left', value: 0 },
      { name: 'right', value: 0, highlight: true },
      { name: 'window', value: [10] },
    ],
    arrays: [
      {
        id: 'nums',
        label: 'nums',
        values: [10, 1, 2, 4, 7, 2],
        highlightIndices: [0],
        pointerMap: { right: 0, left: 0 },
      },
    ],
    timestamp: 0,
  },
  {
    id: 'window-step-1',
    index: 1,
    line: 9,
    action: 'loop',
    description: 'Shrink window while difference exceeds limit.',
    variables: [
      { name: 'left', value: 1, highlight: true },
      { name: 'right', value: 4 },
      { name: 'max', value: 10 },
      { name: 'min', value: 2 },
    ],
    arrays: [
      {
        id: 'nums',
        label: 'nums',
        values: [10, 1, 2, 4, 7, 2],
        highlightIndices: [1, 2, 3, 4],
        pointerMap: { left: 1, right: 4 },
      },
    ],
    timestamp: 360,
  },
  {
    id: 'window-step-2',
    index: 2,
    line: 13,
    action: 'assign',
    description: 'Update best length with current valid window.',
    variables: [
      { name: 'left', value: 1 },
      { name: 'right', value: 4 },
      { name: 'best', value: 4, highlight: true },
    ],
    arrays: [
      {
        id: 'nums',
        label: 'nums',
        values: [10, 1, 2, 4, 7, 2],
        highlightIndices: [1, 2, 3, 4],
        pointerMap: { left: 1, right: 4 },
      },
    ],
    timestamp: 520,
  },
]

const slidingWindowBundle: ExampleBundle = {
  signature: 'function longestSubarrayWithinLimit',
  example: {
    id: 'sliding-window',
    title: 'Sliding Window (Limit)',
    difficulty: 'intermediate',
    description: 'Maintain a dynamic window while ensuring the max-min difference stays within a limit.',
    categories: ['Sliding Window', 'Arrays'],
    code: slidingWindowCode,
    input: '[10, 1, 2, 4, 7, 2]',
    algorithmName: 'Sliding Window with Limit',
  },
  trace: {
    algorithmName: 'Sliding Window with Limit',
    language: 'javascript',
    steps: slidingWindowTraceSteps,
    durationMs: 780,
    metadata: {
      complexity: 'O(n^2) with naive min/max',
      note: 'Replace Math.max/min with monotonic deques to reach O(n).',
    },
  },
}

// Recursion ------------------------------------------------

const recursionCode = `function factorial(n) {
  if (n === 0) {
    return 1;
  }
  return n * factorial(n - 1);
}

console.log(factorial(4));`

const recursionTraceSteps: TraceStep[] = [
  {
    id: 'factorial-step-0',
    index: 0,
    line: 2,
    action: 'call',
    description: 'Call factorial(4), awaiting factorial(3).',
    variables: [
      { name: 'n', value: 4, highlight: true },
    ],
    arrays: [],
    timestamp: 0,
  },
  {
    id: 'factorial-step-1',
    index: 1,
    line: 2,
    action: 'call',
    description: 'Call factorial(3), awaiting factorial(2).',
    variables: [
      { name: 'n', value: 3, highlight: true },
    ],
    arrays: [],
    timestamp: 120,
  },
  {
    id: 'factorial-step-2',
    index: 2,
    line: 2,
    action: 'call',
    description: 'Call factorial(2), awaiting factorial(1).',
    variables: [
      { name: 'n', value: 2, highlight: true },
    ],
    arrays: [],
    timestamp: 240,
  },
  {
    id: 'factorial-step-3',
    index: 3,
    line: 4,
    action: 'return',
    description: 'Return 1 for base case factorial(0).',
    variables: [
      { name: 'return', value: 1 },
    ],
    arrays: [],
    timestamp: 360,
  },
  {
    id: 'factorial-step-4',
    index: 4,
    line: 4,
    action: 'return',
    description: 'Unwind stack: factorial(2) = 2 * 1.',
    variables: [
      { name: 'n', value: 2 },
      { name: 'return', value: 2, highlight: true },
    ],
    arrays: [],
    timestamp: 480,
  },
]

const recursionBundle: ExampleBundle = {
  signature: 'function factorial',
  example: {
    id: 'recursion-factorial',
    title: 'Recursion (Factorial)',
    difficulty: 'beginner',
    description: 'Classic recursion base case and call stack unwinding walkthrough.',
    categories: ['Recursion', 'Math'],
    code: recursionCode,
    input: '4',
    algorithmName: 'Factorial',
  },
  trace: {
    algorithmName: 'Factorial',
    language: 'javascript',
    steps: recursionTraceSteps,
    durationMs: 620,
    metadata: {
      complexity: 'O(n)',
      recursionDepth: 4,
    },
  },
}

// Public exports ------------------------------------------------

export const exampleBundles: ExampleBundle[] = [
  bubbleSortBundle,
  twoSumBundle,
  mergeSortBundle,
  slidingWindowBundle,
  recursionBundle,
]

export const defaultExamples: AlgorithmExample[] = exampleBundles.map((bundle) => bundle.example)

export const exampleTraceMap: Record<string, ExecutionTrace> = Object.fromEntries(
  exampleBundles.map((bundle) => [bundle.example.id, bundle.trace]),
) as Record<string, ExecutionTrace>

export function findTraceBySignature(code: string): ExecutionTrace | null {
  const normalized = code.trim()
  const bundle = exampleBundles.find((candidate) => normalized.startsWith(candidate.signature))
  if (!bundle) return null
  return JSON.parse(JSON.stringify(bundle.trace)) as ExecutionTrace
}

