import { test } from "node:test";
import assert from "node:assert/strict";
import { fold, FOLD_FROM, FOLD_TO } from "../src/lib/fold";

test("search ignores Azerbaijani letters, the same way in JS and SQL", () => {
  assert.equal(fold("Gəncə Kişi"), "gence kisi");
  assert.equal(fold("İSMAYILLI"), "ismayilli");
  assert.equal([...FOLD_FROM].length, [...FOLD_TO].length);
  [...FOLD_FROM].forEach((c, i) => assert.equal(fold(c), [...FOLD_TO][i]));
});
