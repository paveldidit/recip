/**
 * Long words with large text (decision 275), for a text inside an `@container`: a word wider than its line breaks
 * instead of running off the screen. Words are hyphenated only where the container is narrow compared to the text
 * size (below 16rem); at normal text size every phone is wider, so line breaks stay as they were. The text needs
 * the right `lang`, otherwise English words are hyphenated by German rules.
 */
export const longWords = 'break-words @max-[16rem]:hyphens-auto';
