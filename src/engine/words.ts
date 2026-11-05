export function wordTokens(text: string): string[] {
  return text.split(/\s+/).filter(Boolean);
}

export function joinWords(tokens: string[]): string {
  return tokens.join(" ");
}

export function sliceText(text: string, startWord: number, wordCount: number): string {
  return joinWords(wordTokens(text).slice(startWord, startWord + wordCount));
}
