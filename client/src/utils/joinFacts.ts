/** Facts on one line, such as "React · Rust". A line never starts with a dot. */
export const joinFacts = (facts: readonly string[]): string => facts.join('\u00A0· ');
