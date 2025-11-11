import type { StoryboardProblem } from '../../types/story'

export const longestSubstringStoryboard: StoryboardProblem = {
  id: 'longest-substring-without-repeat',
  title: 'Longest Substring Without Repeating Characters',
  category: 'Strings',
  description:
    'Use a sliding window with two pointers and a character index map to keep substrings unique while tracking the maximum length.',
  steps: [
    {
      id: 'initialize-window',
      title: 'Initialize the window',
      question: 'Where do we start scanning the string?',
      explanation:
        'We begin with both pointers at the start of the string. The window contains only the first character so far.',
      whatChanged: 'Window created at index 0, map is empty, max length is 0.',
      whyItMatters:
        'Visualizing the window makes it clear that every decision will either expand or shrink this segment while preserving uniqueness.',
      hint: 'A window is just the current substring we are considering.',
      data: {
        array: {
          id: 'chars',
          label: 'Input Characters',
          values: ['a', 'b', 'c', 'a', 'b', 'c'],
          pointers: { left: 0, right: 0 },
          highlight: [0],
        },
        map: {
          id: 'char-index',
          label: 'Last Seen Index',
          entries: [],
        },
        metric: [
          { id: 'maxLen', label: 'Max Length', value: 0 },
          { id: 'window', label: 'Current Window', value: '[a]' },
        ],
      },
    },
    {
      id: 'expand-right-pointer',
      title: 'Expand to include unique characters',
      question: 'How do we grow the window when the character is new?',
      explanation:
        'The right pointer moves forward, and the new character is recorded in the map. The window stays valid because each character is unique.',
      whatChanged: 'Right pointer advanced, character recorded in map, max length updated.',
      whyItMatters:
        'This step shows the core action: expand while unique. Learners see the map and window grow together.',
      hint: 'Ask yourself: does the character already exist in the window map?',
      data: {
        array: {
          id: 'chars',
          label: 'Input Characters',
          values: ['a', 'b', 'c', 'a', 'b', 'c'],
          pointers: { left: 0, right: 2 },
          highlight: [0, 1, 2],
        },
        map: {
          id: 'char-index',
          label: 'Last Seen Index',
          entries: [
            { key: 'a', value: 0 },
            { key: 'b', value: 1 },
            { key: 'c', value: 2 },
          ],
          highlight: ['a', 'b', 'c'],
        },
        metric: [
          { id: 'maxLen', label: 'Max Length', value: 3 },
          { id: 'window', label: 'Current Window', value: '[a, b, c]' },
        ],
      },
    },
    {
      id: 'duplicate-detected',
      title: 'Duplicate encountered',
      question: 'What happens when the new character is already in the window?',
      explanation:
        'The character `a` repeats. We cannot expand further without breaking uniqueness, so we prepare to move the left pointer.',
      whatChanged: 'Duplicate highlighted; we plan to shrink the window.',
      whyItMatters:
        'Learners see that adding a repeated character is the trigger for shrinking the window.',
      hint: 'Which pointer should move to remove the duplicate?',
      data: {
        array: {
          id: 'chars',
          label: 'Input Characters',
          values: ['a', 'b', 'c', 'a', 'b', 'c'],
          pointers: { left: 0, right: 3 },
          highlight: [0, 3],
        },
        map: {
          id: 'char-index',
          label: 'Last Seen Index',
          entries: [
            { key: 'a', value: 0 },
            { key: 'b', value: 1 },
            { key: 'c', value: 2 },
          ],
          highlight: ['a'],
        },
        metric: [
          { id: 'maxLen', label: 'Max Length', value: 3 },
          { id: 'window', label: 'Current Window', value: '[a, b, c, a]' },
        ],
      },
    },
    {
      id: 'shrink-window',
      title: 'Shrink the window from the left',
      question: 'How do we restore uniqueness after a duplicate?',
      explanation:
        'Move the left pointer rightwards until the duplicate character is removed. The map is updated to reflect new indices.',
      whatChanged: 'Left pointer moved, stale entries removed, window is valid again.',
      whyItMatters:
        'Shows the maintenance step: shrinking keeps the window valid without restarting.',
      data: {
        array: {
          id: 'chars',
          label: 'Input Characters',
          values: ['a', 'b', 'c', 'a', 'b', 'c'],
          pointers: { left: 1, right: 3 },
          highlight: [1, 2, 3],
        },
        map: {
          id: 'char-index',
          label: 'Last Seen Index',
          entries: [
            { key: 'a', value: 3 },
            { key: 'b', value: 1 },
            { key: 'c', value: 2 },
          ],
          highlight: ['a'],
        },
        metric: [
          { id: 'maxLen', label: 'Max Length', value: 3 },
          { id: 'window', label: 'Current Window', value: '[b, c, a]' },
        ],
      },
    },
    {
      id: 'continue-scanning',
      title: 'Continue scanning the string',
      question: 'What happens as we march forward?',
      explanation:
        'Repeat the expand-or-shrink strategy: right pointer moves, map updates, max length refreshes when the window grows.',
      whatChanged: 'Window shifted, max length bumped when needed.',
      whyItMatters:
        'Learners internalize the rhythm of expand vs shrink, seeing a pattern rather than memorizing code.',
      data: {
        array: {
          id: 'chars',
          label: 'Input Characters',
          values: ['a', 'b', 'c', 'a', 'b', 'c'],
          pointers: { left: 2, right: 5 },
          highlight: [2, 3, 4, 5],
        },
        map: {
          id: 'char-index',
          label: 'Last Seen Index',
          entries: [
            { key: 'a', value: 3 },
            { key: 'b', value: 4 },
            { key: 'c', value: 5 },
          ],
          highlight: ['b', 'c'],
        },
        metric: [
          { id: 'maxLen', label: 'Max Length', value: 3 },
          { id: 'window', label: 'Current Window', value: '[c, a, b, c]' },
        ],
      },
    },
    {
      id: 'final-answer',
      title: 'Report the maximum length',
      question: 'How do we summarize the work done?',
      explanation:
        'After scanning the entire string, the recorded maximum window length is the answer.',
      whatChanged: 'Algorithm completes, final max length highlighted.',
      whyItMatters:
        'Reinforces that the length was captured during scanning—no extra pass needed.',
      data: {
        array: {
          id: 'chars',
          label: 'Input Characters',
          values: ['a', 'b', 'c', 'a', 'b', 'c'],
          pointers: { left: 3, right: 6 },
          highlight: [2, 3, 4],
        },
        map: {
          id: 'char-index',
          label: 'Last Seen Index',
          entries: [
            { key: 'a', value: 3 },
            { key: 'b', value: 4 },
            { key: 'c', value: 5 },
          ],
        },
        metric: [
          { id: 'maxLen', label: 'Max Length', value: 3 },
          { id: 'window', label: 'Winning Window', value: '[a, b, c]' },
        ],
      },
    },
  ],
}
