/** 练习页筛选项：页面与左侧“设置题型”面板共用同一份取值，避免两边不一致。 */

export const DIFFICULTY_VALUES = ["easy", "medium", "hard"] as const;
export const READING_TYPE_VALUES = ["long_reading", "paragraph_matching", "banked_cloze"] as const;
export const LISTENING_TYPE_VALUES = ["short_dialogue", "long_lecture"] as const;
/** 写译练习的题型分类：作文 / 翻译 */
export const WRITING_KIND_VALUES = ["composition", "translation"] as const;

export type Difficulty = (typeof DIFFICULTY_VALUES)[number];
export type ReadingType = (typeof READING_TYPE_VALUES)[number];
export type ListeningType = (typeof LISTENING_TYPE_VALUES)[number];
export type WritingKind = (typeof WRITING_KIND_VALUES)[number];

/** 写译类型 → 接口 question_type 参数（作文含议论文/说明文/应用文，后端支持逗号多值） */
export const WRITING_KIND_QUESTION_TYPE: Record<WritingKind, string> = {
  composition: "argumentative,expository,applied_writing",
  translation: "translation",
};

/** 读取 URL 参数；不在允许集合内时返回空串（表示“全部”）。 */
export function pickOption<T extends string>(
  value: string | null,
  options: readonly T[],
): T | "" {
  return options.includes(value as T) ? (value as T) : "";
}
