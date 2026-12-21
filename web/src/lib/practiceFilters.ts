/** 练习页筛选项：页面与左侧“设置题型”面板共用同一份取值，避免两边不一致。 */

export const DIFFICULTY_VALUES = ["easy", "medium", "hard"] as const;
export const READING_TYPE_VALUES = ["long_reading", "paragraph_matching", "banked_cloze"] as const;
export const LISTENING_TYPE_VALUES = ["short_dialogue", "long_lecture"] as const;
export const WRITING_TOPIC_VALUES = ["argumentative", "expository", "applied_writing"] as const;

export type Difficulty = (typeof DIFFICULTY_VALUES)[number];
export type ReadingType = (typeof READING_TYPE_VALUES)[number];
export type ListeningType = (typeof LISTENING_TYPE_VALUES)[number];
export type WritingTopic = (typeof WRITING_TOPIC_VALUES)[number];

/** 读取 URL 参数；不在允许集合内时返回空串（表示“全部”）。 */
export function pickOption<T extends string>(
  value: string | null,
  options: readonly T[],
): T | "" {
  return options.includes(value as T) ? (value as T) : "";
}
