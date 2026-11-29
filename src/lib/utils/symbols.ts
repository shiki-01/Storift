/**
 * 記号パレット(執筆画面のツールバーの「記号」)に並べる特殊記号。
 * 対になる括弧は、選択中の文字列を囲み、選択が無ければ括弧の内側にカーソルを置く。
 */

export interface SymbolItem {
	/** 入れる文字列(括弧は開き側) */
	text: string;
	/** 対になる閉じ側(括弧のときだけ) */
	close?: string;
	/** 読み上げ・ツールチップ用の名前 */
	name: string;
	/** 検索用の読み(ひらがな。空白区切りで複数) */
	reading?: string;
}

export interface SymbolGroup {
	id: string;
	label: string;
	items: SymbolItem[];
}

const pair = (open: string, close: string, name: string, reading: string): SymbolItem => ({
	text: open,
	close,
	name,
	reading
});
const one = (text: string, name: string, reading: string): SymbolItem => ({ text, name, reading });

export const SYMBOL_GROUPS: readonly SymbolGroup[] = [
	{
		id: 'brackets',
		label: '括弧',
		items: [
			pair('「', '」', 'かぎ括弧', 'かぎかっこ'),
			pair('『', '』', '二重かぎ括弧', 'にじゅうかぎかっこ'),
			pair('（', '）', '丸括弧', 'まるかっこ'),
			pair('【', '】', '隅付き括弧', 'すみつきかっこ'),
			pair('〈', '〉', '山括弧', 'やまかっこ'),
			pair('《', '》', '二重山括弧', 'にじゅうやまかっこ るび'),
			pair('〔', '〕', '亀甲括弧', 'きっこうかっこ'),
			pair('［', '］', '角括弧', 'かくかっこ'),
			pair('“', '”', 'ダブルクォーテーション', 'だぶるくぉーてーしょん いんよう かっこ'),
			pair('〝', '〟', 'ちょんちょん括弧', 'ちょんちょんかっこ')
		]
	},
	{
		id: 'punctuation',
		label: '約物',
		items: [
			one('……', '三点リーダー(2 つ)', 'さんてんりーだー てんてん'),
			one('――', 'ダッシュ(2 つ)', 'だっしゅ せん'),
			one('…', '三点リーダー', 'さんてんりーだー てんてん'),
			one('‥', '二点リーダー', 'にてんりーだー てんてん'),
			one('・', '中黒', 'なかぐろ てん'),
			one('〜', '波ダッシュ', 'なみだっしゅ から'),
			one('！', '感嘆符', 'かんたんふ びっくり'),
			one('？', '疑問符', 'ぎもんふ はてな'),
			one('‼', '二重感嘆符', 'にじゅうかんたんふ びっくり'),
			one('⁉', '感嘆疑問符', 'かんたんぎもんふ びっくり はてな'),
			one('！？', '感嘆符と疑問符', 'かんたんふ ぎもんふ びっくり はてな'),
			one('※', '米印', 'こめじるし'),
			one('〃', '同じく', 'おなじく おなじ'),
			one('々', '繰り返し記号', 'くりかえし おなじ'),
			one('ゝ', '一の字点', 'いちのじてん くりかえし'),
			one('〆', 'しめ', 'しめ')
		]
	},
	{
		id: 'marks',
		label: '記号',
		items: [
			one('○', '丸', 'まる'),
			one('●', '黒丸', 'くろまる まる'),
			one('◎', '二重丸', 'にじゅうまる まる'),
			one('◇', 'ひし形', 'ひしがた'),
			one('◆', '黒ひし形', 'くろひしがた ひしがた'),
			one('□', '四角', 'しかく'),
			one('■', '黒四角', 'くろしかく しかく'),
			one('△', '三角', 'さんかく'),
			one('▲', '黒三角', 'くろさんかく さんかく'),
			one('☆', '白星', 'しろぼし ほし'),
			one('★', '黒星', 'くろぼし ほし'),
			one('♪', '音符', 'おんぷ'),
			one('♡', 'ハート', 'はーと'),
			one('×', 'かける', 'かける ばつ'),
			one('→', '右矢印', 'みぎやじるし やじるし'),
			one('←', '左矢印', 'ひだりやじるし やじるし'),
			one('↑', '上矢印', 'うえやじるし やじるし'),
			one('↓', '下矢印', 'したやじるし やじるし'),
			one('〒', '郵便記号', 'ゆうびん'),
			one('♯', 'シャープ', 'しゃーぷ')
		]
	}
];

/** 記号を入れるときの文字列とカーソルの戻し量(selected は選択中の文字列) */
export function symbolInsertion(
	item: SymbolItem,
	selected = ''
): { text: string; caretBack: number } {
	if (!item.close) return { text: item.text, caretBack: 0 };
	return {
		text: `${item.text}${selected}${item.close}`,
		caretBack: selected ? 0 : item.close.length
	};
}

/** カタカナをひらがなにする(検索の表記ゆれ用) */
function toHiragana(text: string): string {
	return text.replace(/[\u30a1-\u30f6]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
}

/** 名前・読み・分類名・記号そのもので絞り込む。空なら null(絞り込まない) */
export function searchSymbols(query: string): SymbolItem[] | null {
	const q = toHiragana(query.trim().toLowerCase());
	if (!q) return null;
	return SYMBOL_GROUPS.flatMap((group) =>
		group.items.filter((item) =>
			[item.text, item.close ?? '', item.name, item.reading ?? '', group.label].some((field) =>
				toHiragana(field.toLowerCase()).includes(q)
			)
		)
	);
}
