import { hhEmailParser } from "./hh.parser.js";
import type { EmailParser } from "./types.js";

const parsers: EmailParser[] = [
  hhEmailParser,
];

export function findEmailParser(sender: string): EmailParser | null {
  return parsers.find(parser => parser.matchesSender(sender)) ?? null;
}
