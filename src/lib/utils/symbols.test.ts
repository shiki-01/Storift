import { describe, expect, it } from 'vitest';
import { SYMBOL_GROUPS, searchSymbols, symbolInsertion } from './symbols';

describe('symbolInsertion', () => {
	const kagi = SYMBOL_GROUPS[0].items[0];

	it('括弧は選択が無ければ内側にカーソルを置く', () => {
		expect(symbolInsertion(kagi)).toEqual({ text: '「」', caretBack: 1 });
	});

	it('括弧は選択中の文字列を囲む', () => {
		expect(symbolInsertion(kagi, '台詞')).toEqual({ text: '「台詞」', caretBack: 0 });
	});

	it('単独の記号はそのまま入れる', () => {
		expect(symbolInsertion({ text: '※', name: '米印', reading: 'こめじるし' }, '選択')).toEqual({
			text: '※',
			caretBack: 0
		});
	});

	it('記号の重複が無い', () => {
		const all = SYMBOL_GROUPS.flatMap((g) => g.items.map((i) => i.text));
		expect(new Set(all).size).toBe(all.length);
	});
});

describe('searchSymbols', () => {
	it('空なら絞り込まない', () => {
		expect(searchSymbols('  ')).toBeNull();
	});

	it('読みで探せる(カタカナでも)', () => {
		expect(searchSymbols('こめ')?.map((i) => i.text)).toEqual(['※']);
		expect(searchSymbols('ホシ')?.map((i) => i.text)).toEqual(['☆', '★']);
	});

	it('分類名で探せる', () => {
		expect(searchSymbols('括弧')?.length).toBe(SYMBOL_GROUPS[0].items.length);
	});

	it('すべての記号に読みがある', () => {
		expect(SYMBOL_GROUPS.flatMap((g) => g.items).every((i) => !!i.reading)).toBe(true);
	});
});
