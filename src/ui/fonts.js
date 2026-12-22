// 言葉ごとの字の選び方。漢字は、同じ文字でも日本語・簡体字・繁体字で形が違う（例: 直）。
// 日本語の字は作品に入れてあるので、端末に日本語の字がなくても正しい形になる。styles/style.css と同じ順にそろえる。
const ja = '"Seiza Zen Maru","Hiragino Maru Gothic ProN","Hiragino Sans","BIZ UDPGothic","Yu Gothic","Meiryo","Noto Sans JP","Noto Sans CJK JP",sans-serif';
const FONTS = {
  ja, 'zh-Hans': '"PingFang SC","Noto Sans SC","Noto Sans CJK SC","Microsoft YaHei",sans-serif', 'zh-Hant': '"PingFang TC","Noto Sans TC","Noto Sans CJK TC","Microsoft JhengHei",sans-serif',
  ko: '"Apple SD Gothic Neo","Noto Sans KR","Noto Sans CJK KR","Malgun Gothic",sans-serif', th: '"Thonburi","Noto Sans Thai","Leelawadee UI",sans-serif',
};
export const fontOf = (lang) => FONTS[lang] || 'ui-rounded,"SF Pro Rounded","Nunito","Segoe UI","Noto Sans",sans-serif';
// 画像に字を書く前に、その言葉を伝える（対応していないブラウザでは、上の字の順だけが効く）
export function speak(cv, lang) { cv.lang = lang; const c = cv.getContext('2d'); if ('lang' in c) c.lang = lang; return c; }
// 字が届くまで待つ。届かなくても4秒で先へ進む
export function ready(lang) {
  if (lang !== 'ja' || !document.fonts?.load) return Promise.resolve();
  return Promise.race([Promise.all([500, 700].map((w) => document.fonts.load(`${w} 20px "Seiza Zen Maru"`, '直'))).catch(() => {}), new Promise((ok) => setTimeout(ok, 4000))]);
}
