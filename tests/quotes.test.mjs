import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const context = { window: {} };
vm.runInNewContext(readFileSync(new URL("../static/modules/quotes.js", import.meta.url), "utf8"), context);
const { createBook, dailyQuote } = context.window.ZGQuotes;
const bars = [
  {time:"2024-03-03", open:58.15, high:58.8, low:58.05, close:58.55, volume:4043181},
  {time:"2024-03-04", open:58.50, high:58.7, low:58.15, close:58.70, volume:2467338},
];
const latest = dailyQuote("1120", bars, "tradingview");

test("a daily close and previous close drive every copy of the symbol", () => {
  const book = createBook();
  book.accept({s:"1120", day:"2024-03-03", lp:58.55, cp:1.04}, "export");
  assert.ok(book.accept(latest, "chart"));
  for (const tf of ["1d", "1wk", "5m"]) {
    const row = {s:"1120", tf, lp:50, cp:3};
    book.apply(row);
    assert.equal(row.lp, 58.7);
    assert.equal(row.cp, 0.26);
    assert.equal(row.tf, tf);
  }
  assert.equal(book.accept({...latest, day:"2024-03-03", lp:50}, "chart"), false);
  assert.equal(book.accept({...latest, lp:50}, "export"), false);
  assert.equal(book.accept({...latest, lp:50, updated:1}, "batch"), false);
  assert.equal(book.get("1120").lp, 58.7);
});

test("a full newer OHLCV session is appended once without mutating cached history", () => {
  const book = createBook();
  book.accept(latest, "batch");
  const original = bars.slice(0, 1);
  const updated = book.reconcile("1120", original, false);
  assert.equal(original.length, 1);
  assert.equal(updated.length, 2);
  assert.equal(updated[1].close, 58.7);
  assert.equal(book.reconcile("1120", updated, true).length, 2);
  assert.equal(book.reconcile("1120", updated, false), updated);
});

test("invalid quotes, intraday candles, and missing bars never invent prices", () => {
  const book = createBook();
  for (const lp of [-1, 0, NaN, Infinity]) assert.equal(book.accept({...latest, lp}, "chart"), false);
  assert.equal(dailyQuote("1120", [bars[0], {...bars[1], time:1700000000}]), null);
  assert.equal(book.accept({...latest, day:"2999-01-01"}, "batch"), false);
  book.accept({...latest, bar:null}, "batch");
  const original = bars.slice(0, 1);
  assert.equal(book.reconcile("1120", original, false), original);
  assert.equal(book.get("2222"), undefined);
});
