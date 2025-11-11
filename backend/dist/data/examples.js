"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.exampleCatalog = void 0;
exports.listExamples = listExamples;
exports.getExampleTrace = getExampleTrace;
const bubbleSort = {
    id: 'bubble-sort',
    title: 'Bubble Sort',
    difficulty: 'beginner',
    description: 'Classic comparison-based sorting algorithm that repeatedly swaps adjacent elements if they are out of order.',
    categories: ['Sorting', 'Brute Force'],
    code: `function bubbleSort(arr) {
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
console.log(result);`,
    input: '[5, 1, 4, 2, 8]',
    algorithmName: 'Bubble Sort',
    trace: {
        id: 'example-bubble',
        algorithmName: 'Bubble Sort',
        language: 'javascript',
        steps: [
            {
                id: 'bubble-step-0',
                index: 0,
                line: 2,
                action: 'loop',
                description: 'For loop initialisation',
                variables: [
                    { name: 'i', value: 0, highlight: true },
                    { name: 'n', value: 5 },
                ],
                arrays: [
                    {
                        id: 'arr-0',
                        label: 'arr',
                        values: [5, 1, 4, 2, 8],
                        highlightIndices: [],
                        pointerMap: { i: 0 },
                    },
                ],
                timestamp: 0,
            },
        ],
        durationMs: 0,
    },
};
const twoSum = {
    id: 'two-sum',
    title: 'Two Sum (Hash Map)',
    difficulty: 'beginner',
    description: 'Use a hash map to store complements and find the first pair summing to the target.',
    categories: ['Arrays', 'Hash Map'],
    code: `function twoSum(nums, target) {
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
console.log(twoSum(nums, target));`,
    input: '[2, 7, 11, 15]',
    algorithmName: 'Two Sum',
    trace: {
        id: 'example-two-sum',
        algorithmName: 'Two Sum',
        language: 'javascript',
        steps: [],
        durationMs: 0,
    },
};
const mergeSort = {
    id: 'merge-sort',
    title: 'Merge Sort',
    difficulty: 'intermediate',
    description: 'Divide-and-conquer sorting algorithm that merges sorted subarrays.',
    categories: ['Sorting', 'Divide & Conquer'],
    code: `function mergeSort(arr) {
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
console.log(mergeSort(input));`,
    input: '[8, 3, 5, 1, 4, 2]',
    algorithmName: 'Merge Sort',
    trace: {
        id: 'example-merge-sort',
        algorithmName: 'Merge Sort',
        language: 'javascript',
        steps: [],
        durationMs: 0,
    },
};
const slidingWindow = {
    id: 'sliding-window',
    title: 'Sliding Window (Limit)',
    difficulty: 'intermediate',
    description: 'Maintain a dynamic window while ensuring the max-min difference stays within a limit.',
    categories: ['Sliding Window', 'Arrays'],
    code: `function longestSubarrayWithinLimit(nums, limit) {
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
console.log(longestSubarrayWithinLimit(nums, 5));`,
    input: '[10, 1, 2, 4, 7, 2]',
    algorithmName: 'Sliding Window with Limit',
    trace: {
        id: 'example-window',
        algorithmName: 'Sliding Window with Limit',
        language: 'javascript',
        steps: [],
        durationMs: 0,
    },
};
const factorial = {
    id: 'recursion-factorial',
    title: 'Recursion (Factorial)',
    difficulty: 'beginner',
    description: 'Classic recursion base case and call stack unwinding walkthrough.',
    categories: ['Recursion', 'Math'],
    code: `function factorial(n) {
  if (n === 0) {
    return 1;
  }
  return n * factorial(n - 1);
}

console.log(factorial(4));`,
    input: '4',
    algorithmName: 'Factorial',
    trace: {
        id: 'example-factorial',
        algorithmName: 'Factorial',
        language: 'javascript',
        steps: [],
        durationMs: 0,
    },
};
exports.exampleCatalog = [bubbleSort, twoSum, mergeSort, slidingWindow, factorial];
function listExamples() {
    return exports.exampleCatalog.map((example) => {
        const { trace, ...rest } = example;
        void trace;
        return rest;
    });
}
function getExampleTrace(id) {
    const match = exports.exampleCatalog.find((example) => example.id === id);
    return match ? match.trace : null;
}
//# sourceMappingURL=examples.js.map