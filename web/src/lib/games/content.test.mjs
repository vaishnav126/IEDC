import test from 'node:test';
import assert from 'node:assert/strict';
import { loadCompiled } from './test-utils.mjs';

const quiz = loadCompiled('config/tech-quiz.js');
const words = loadCompiled('config/word-guess.js');
const logic = loadCompiled('config/logic-gates.js');
const games = loadCompiled('config/games.js');
const nav = loadCompiled('config/navigation.js');

test('six V1 games are registered consistently in config and navigation', () => {
  const expected = ['word-guess', 'mini-sudoku', 'number-merge', 'memory-match', 'logic-gates', 'tech-quiz'];
  assert.deepEqual(games.GAMES.map((g) => g.slug), expected);
  const available = nav.GAME_ITEMS.filter((g) => g.status === 'available' && g.ready);
  assert.deepEqual(available.map((g) => g.key), expected);
  for (const game of games.GAMES) {
    const item = available.find((g) => g.key === game.slug);
    assert.ok(item, `Missing nav item for ${game.slug}`);
    assert.equal(item.href, game.route);
    assert.equal(item.daily === true, game.daily === true);
  }
});

test('startup and tech quiz has 40+ valid, unique questions with explanations', () => {
  assert.ok(quiz.QUIZ_QUESTIONS.length >= 40, `Expected 40+ questions, got ${quiz.QUIZ_QUESTIONS.length}`);
  const ids = new Set();
  for (const q of quiz.QUIZ_QUESTIONS) {
    assert.ok(!ids.has(q.id), `Duplicate question id: ${q.id}`);
    ids.add(q.id);
    assert.ok(['startup', 'electronics', 'tech'].includes(q.category), `Bad category: ${q.id}`);
    assert.ok(typeof q.question === 'string' && q.question.trim().length > 0, `Empty question: ${q.id}`);
    assert.equal(q.options.length, 4, `Expected 4 options: ${q.id}`);
    assert.ok(Number.isInteger(q.answerIndex) && q.answerIndex >= 0 && q.answerIndex < 4, `Bad answerIndex: ${q.id}`);
    assert.ok(typeof q.explanation === 'string' && q.explanation.trim().length > 0, `Missing explanation: ${q.id}`);
    const uniqOptions = new Set(q.options.map((o) => o.trim().toLowerCase()));
    assert.equal(uniqOptions.size, 4, `Duplicate options in ${q.id}`);
  }
});

test('word guess bank contains 5-letter lowercase words', () => {
  assert.ok(words.WORD_GUESS_WORDS.length >= 300);
  assert.equal(words.WORD_LENGTH, 5);
  assert.equal(words.MAX_GUESSES, 6);
  for (const w of words.WORD_GUESS_WORDS) {
    assert.match(w, /^[a-z]{5}$/, `Invalid word: ${w}`);
  }
  assert.equal(new Set(words.WORD_GUESS_WORDS).size, words.WORD_GUESS_WORDS.length, 'Duplicate words in bank');
});

test('logic gates levels have required metadata and unique ids', () => {
  assert.equal(logic.LOGIC_LEVELS.length, 20);
  const ids = new Set();
  for (const level of logic.LOGIC_LEVELS) {
    assert.ok(!ids.has(level.id), `Duplicate level id: ${level.id}`);
    ids.add(level.id);
    assert.ok(level.name && level.description && level.hint && level.explanation, `Missing metadata: ${level.id}`);
    assert.ok(level.inputs.length >= 1, `No inputs: ${level.id}`);
    assert.ok(level.gates.some((g) => g.id === level.outputFrom), `outputFrom gate missing: ${level.id}`);
  }
});
