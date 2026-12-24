import type { TextModel } from "@owed/core";
import replies from "./replies";
import types from "./types";
import vocab from "./words";

/** About 200 KB, so load this with a dynamic import and only where it's used. */
export const TYPES: TextModel = { ...types, vocab };
export const REPLIES: TextModel = { ...replies, vocab };
