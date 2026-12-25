/**
 * 每张封面的底色和字色，白天、夜里各一份：
 *   [底色, 字色, 顶栏玻璃, 翻页器玻璃]
 * 玻璃写 d（通透配白字）、l（通透配黑字）、''（常规玻璃）；不写就看底下的亮暗自己定。
 */
const FIELDS = {
  '1776120001001': [['#0f1626', '#fff', 'd', 'l'], ['#111520', '#eef2f7', 'd', 'd']],
  '1766735622630': [['#140c08', '#fff', 'd', ''], ['#140c08', '#f3efeb', 'd', '']],
  '1775256002002': [['#e97343', '#1d1d1f', 'l', 'l'], ['#263b32', '#eef3ef', 'd', 'd']],
  '1772145604004': [['#ececf0', '#1d1d1f', 'l', 'l'], ['#303135', '#ecebe8', 'd', 'd']],
  '1773960003003': [['#e4e4ea', '#1d1d1f'], ['#85858a', '#141414']],
  '1770417605005': [['#0a7773', '#fff'], ['#1c4a47', '#eef4f3']],
  '1768862406006': [['#cf2f19', '#fff'], ['#74291d', '#f7ece9']],
  '1765584007007': [['#c9dcd2', '#1d1d1f'], ['#3b4b44', '#edf1ee']],
  '1762905608008': [['#ffc2d4', '#1d1d1f'], ['#5e4049', '#f7eef1']],
  '1759708809009': [['#1c1c1f', '#fff', 'd'], ['#1d1d1c', '#e7e5e0', 'd']],
};

/** 自己写的文章没有专门的画，用「写完那天的天光」 */
const DAYLIGHT_FIELD = [['#0f1626', '#fff', 'd', ''], ['#111520', '#eef2f7', 'd', 'd']];

/** 需要特殊摆放的几张：图形靠左对齐、图的左缘渐隐融合消除竖直硬切 */
const ALIGN_LEFT = new Set(['1776120001001', '1765584007007', '1759708809009']);
const FADE_LEFT = new Set(['1776120001001', '1766735622630', '1772145604004']);

/** 照片封面与署名 */
export const PHOTOS = {
  '1766735622630': {
    src: './photos/noodle.webp',
    alt: '一碗热干面，俯拍',
    credit: '题头照片：ZhengZhou，CC BY-SA 4.0，有裁切',
  },
};

export function coverField(id) {
  const [day, night] = FIELDS[id] || DAYLIGHT_FIELD;
  const tones = (k) => [k[2] ?? 'auto', k[3] ?? k[2] ?? 'auto'].join(',');
  return {
    background: `light-dark(${day[0]}, ${night[0]})`,
    text: `light-dark(${day[1]}, ${night[1]})`,
    dayTone: tones(day),
    nightTone: tones(night),
    alignLeft: ALIGN_LEFT.has(id),
    fade: FADE_LEFT.has(id),
    photo: Boolean(PHOTOS[id]),
  };
}
