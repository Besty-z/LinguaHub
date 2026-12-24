type AiAssistantAvatarProps = { size?: "small" | "large"; className?: string };

export default function AiAssistantAvatar({ size = "small", className = "" }: AiAssistantAvatarProps) {
  const dimension = size === "large" ? 88 : 42;
  return (
    <span className={`ai-assistant-avatar ai-assistant-avatar--${size} ${className}`} aria-hidden="true">
      <svg width={dimension} height={dimension} viewBox="0 0 88 88" fill="none" role="presentation">
        <circle cx="44" cy="44" r="42" fill="var(--assistant-avatar-bg)" />
        <path d="M42 29C32 25 28 18 30 10c9 1 15 6 15 15M46 26c4-10 11-14 20-13 0 9-5 15-16 18" stroke="#62885d" strokeWidth="3" strokeLinecap="round" />
        <path d="M44 27c-12 0-20 9-20 22v8c0 12 8 19 20 19s20-7 20-19v-8c0-13-8-22-20-22Z" fill="#9bb88c" />
        <path d="M32 46c1.4-2 3-3 5-3s3.6 1 5 3M46 46c1.4-2 3-3 5-3s3.6 1 5 3" stroke="#30483a" strokeWidth="2.6" strokeLinecap="round" />
        <path d="M38 55c2 3 4 4 6 4s4-1 6-4" stroke="#30483a" strokeWidth="2.6" strokeLinecap="round" />
        <circle cx="31" cy="54" r="3" fill="#d99479" opacity=".7" />
        <circle cx="57" cy="54" r="3" fill="#d99479" opacity=".7" />
        <path d="M29 70h30l5 8H24l5-8Z" fill="#587d56" />
        <path d="M34 70v8m10-8v8m10-8v8" stroke="#f1ead8" strokeWidth="1.5" opacity=".9" />
      </svg>
    </span>
  );
}
