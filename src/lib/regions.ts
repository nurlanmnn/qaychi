import type { Locale } from "./i18n/config";

/** Cities and districts of Azerbaijan: [Azerbaijani name, Russian name]. */
const RAW: [string, string][] = [
  // Cities
  ["Bakı", "Баку"], ["Gəncə", "Гянджа"], ["Sumqayıt", "Сумгаит"], ["Xırdalan", "Хырдалан"],
  ["Mingəçevir", "Мингечевир"], ["Şirvan", "Ширван"], ["Lənkəran", "Ленкорань"], ["Naftalan", "Нафталан"],
  ["Şəki", "Шеки"], ["Yevlax", "Евлах"], ["Naxçıvan", "Нахчыван"], ["Xankəndi", "Ханкенди"], ["Şuşa", "Шуша"],
  // Districts
  ["Abşeron", "Абшерон"], ["Ağcabədi", "Агджабеди"], ["Ağdam", "Агдам"], ["Ağdaş", "Агдаш"], ["Ağstafa", "Агстафа"],
  ["Ağsu", "Агсу"], ["Astara", "Астара"], ["Babək", "Бабек"], ["Balakən", "Балакен"], ["Beyləqan", "Бейлаган"],
  ["Bərdə", "Барда"], ["Biləsuvar", "Билясувар"], ["Cəbrayıl", "Джебраил"], ["Cəlilabad", "Джалилабад"],
  ["Culfa", "Джульфа"], ["Daşkəsən", "Дашкесан"], ["Füzuli", "Физули"], ["Gədəbəy", "Гедабек"],
  ["Goranboy", "Геранбой"], ["Göyçay", "Гёйчай"], ["Göygöl", "Гёйгёль"], ["Hacıqabul", "Гаджигабул"],
  ["Xaçmaz", "Хачмаз"], ["Xızı", "Хызы"], ["Xocalı", "Ходжалы"], ["Xocavənd", "Ходжавенд"], ["İmişli", "Имишли"],
  ["İsmayıllı", "Исмаиллы"], ["Kəlbəcər", "Кельбаджар"], ["Kəngərli", "Кенгерли"], ["Kürdəmir", "Кюрдамир"],
  ["Laçın", "Лачин"], ["Lerik", "Лерик"], ["Masallı", "Масаллы"], ["Neftçala", "Нефтчала"], ["Oğuz", "Огуз"],
  ["Ordubad", "Ордубад"], ["Qax", "Гах"], ["Qazax", "Газах"], ["Qəbələ", "Габала"], ["Qobustan", "Гобустан"],
  ["Quba", "Губа"], ["Qubadlı", "Губадлы"], ["Qusar", "Гусар"], ["Saatlı", "Саатлы"], ["Sabirabad", "Сабирабад"],
  ["Sədərək", "Садарак"], ["Salyan", "Сальяны"], ["Samux", "Самух"], ["Siyəzən", "Сиазань"], ["Şabran", "Шабран"],
  ["Şahbuz", "Шахбуз"], ["Şamaxı", "Шамахы"], ["Şəmkir", "Шамкир"], ["Şərur", "Шарур"], ["Tərtər", "Тертер"],
  ["Tovuz", "Товуз"], ["Ucar", "Уджар"], ["Yardımlı", "Ярдымлы"], ["Zaqatala", "Загатала"], ["Zəngilan", "Зангилан"],
  ["Zərdab", "Зардаб"],
];

const EN_OVERRIDES: Record<string, string> = { "Bakı": "Baku", "Gəncə": "Ganja", "Sumqayıt": "Sumgait" };

function toLatinEn(az: string): string {
  if (EN_OVERRIDES[az]) return EN_OVERRIDES[az];
  const map: Record<string, string> = {
    ə: "a", Ə: "A", ı: "i", İ: "I", ö: "o", Ö: "O", ü: "u", Ü: "U", ş: "sh", Ş: "Sh",
    ç: "ch", Ç: "Ch", ğ: "gh", Ğ: "Gh", x: "kh", X: "Kh", c: "j", C: "J", q: "g", Q: "G",
  };
  return az.replace(/[əƏıİöÖüÜşŞçÇğĞxXcCqQ]/g, (ch) => map[ch] ?? ch);
}

export type Region = { slug: string; az: string; en: string; ru: string };

export const REGIONS: Region[] = RAW.map(([az, ru]) => {
  const en = toLatinEn(az);
  return { slug: en.toLowerCase().replace(/[^a-z]/g, ""), az, en, ru };
});

const BY_SLUG = new Map(REGIONS.map((r) => [r.slug, r]));

export function regionName(slug: string, locale: Locale): string {
  const r = BY_SLUG.get(slug);
  return r ? r[locale] : slug;
}

export function isRegion(slug: string): boolean {
  return BY_SLUG.has(slug);
}

const AZ_ALPHABET = "abcçdeəfgğhxıijkqlmnoöprsştuüvyz";
const RU_ALPHABET = "абвгдеёжзийклмнопрстуфхцчшщъыьэюя";

/** Deterministic alphabetical sort, so server and browser render the same order. */
function sortKey(name: string, locale: Locale): string {
  const alphabet = locale === "az" ? AZ_ALPHABET : locale === "ru" ? RU_ALPHABET : "abcdefghijklmnopqrstuvwxyz";
  return [...name.toLocaleLowerCase(locale === "az" ? "az" : locale).replace("i̇", "i")]
    .map((ch) => {
      const i = alphabet.indexOf(ch);
      return String.fromCharCode(0x100 + (i === -1 ? 200 + (ch.codePointAt(0)! % 50) : i));
    })
    .join("");
}

export function regionsSorted(locale: Locale): Region[] {
  // Baku first: most shops will be there.
  const rest = REGIONS.filter((r) => r.slug !== "baku").sort((a, b) => (sortKey(a[locale], locale) < sortKey(b[locale], locale) ? -1 : 1));
  return [BY_SLUG.get("baku")!, ...rest];
}

/** Regions for the city picker, findable by their name in any of the three languages. */
export function cityOptions(locale: Locale) {
  return regionsSorted(locale).map((r) => ({ value: r.slug, label: r[locale], search: `${r.az} ${r.en} ${r.ru}` }));
}
