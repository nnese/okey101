/** Okey 101 kural metni — oyunda okunabilir referans. */

export interface RuleSection {
  id: string;
  title: string;
  paragraphs: string[];
  bullets?: string[];
}

export const RULE_SECTIONS: RuleSection[] = [
  {
    id: 'tiles',
    title: 'Taşlar',
    paragraphs: [
      '106 taş vardır: sarı, mavi, siyah ve kırmızıda 1–13 (her birinden ikişer) ve 2 sahte okey (★).',
    ],
  },
  {
    id: 'indicator',
    title: 'Gösterge ve okey',
    paragraphs: [
      'Gösterge açılır; okey = aynı renkte bir üst sayı (gösterge 13 ise okey 1’dir).',
      'Gerçek okey (OK) jokerdır: per ve çiftte istediğin taşın yerine geçer.',
      '★ sahte okey joker değildir; yalnızca o elin okey değeri (renk + sayı) olarak oynar. Dokununca değerini görürsün.',
    ],
  },
  {
    id: 'melds',
    title: 'Per: seri ve grup',
    paragraphs: ['En az 3 taşlı geçerli diziye per denir.'],
    bullets: [
      'Seri: aynı renkte ardışık sayılar (ör. sarı 4-5-6). 12-13-1 geçersizdir.',
      'Grup: aynı sayının farklı renkleri, 3 veya 4 taş; aynı renk iki kez olamaz.',
      'Çift: aynı renk + aynı sayıdan iki taş (çift açılışında kullanılır).',
    ],
  },
  {
    id: 'turn',
    title: 'Sıra: çek, aç/işle, at',
    paragraphs: [
      'Sıranda desteden veya (şart varsa) yerdeki son taştan bir taş alırsın; sonra bir taş atarsın.',
      'Yerden taş ancak o taşla elini açabiliyorsan (101) veya açtıktan sonra o taşla geçerli per indirebiliyorsan alınır; alındığı anda perler otomatik iner. Aksi halde yalnızca desteden çekilir.',
    ],
  },
  {
    id: 'open',
    title: 'El açma (101)',
    paragraphs: [
      'İlk açılışta indirdiğin seri/grupların toplamı en az 101 olmalıdır.',
      'Açtıktan sonra 101 şartı kalkar; yeni per indirebilir ve masadaki perlere taş işleyebilirsin.',
      'Çiftle açmak: en az 5 çift (bu masada çift açılışı sadeleştirilmiştir; asıl yol 101’lik perdir).',
    ],
  },
  {
    id: 'attach',
    title: 'Taş işleme',
    paragraphs: [
      'Elini açtıktan sonra (aynı tur veya sonra) ıstakandaki uygun taşları masadaki herhangi bir açık pere işlersin — kendi elin veya rakip.',
      'Seri: aynı renk, uca gelen ardışık sayı. Grup: aynı sayının eksik rengi (en fazla 4 taş).',
      'Bir turda istediğin kadar taş işleyebilir ve yeni per de açabilirsin; 101 yalnızca ilk açılışta gerekir.',
      'Istakada + işaretli taşlar işlenebilir ama zorunlu değildir; atabilir veya yeni perde kullanabilirsin.',
      'İşlemek: taşı seç → yeşil pere dokun/sürükle. Ek per: en az 3 taş seç → Per Aç (kendi açık eline eklenir).',
    ],
  },
  {
    id: 'take-okey',
    title: 'Masadan okey alma',
    paragraphs: [
      'Açtıysan ve masadaki kesinleşmiş bir perde gerçek okey (OK) varsa, okeyin yerine geçtiği taşı koyarak okeyi eline alırsın.',
      'Seride yalnızca okeyin doldurduğu sayı/renk; grupta grubun sayısının eksik rengi. Okey başka okeyle değiştirilmez.',
      'Kendi veya rakip perinden alınabilir. «Okey al»a bas (uygun taş sende varsa otomatik kullanılır).',
      'Aldığın okeyi aynı turda yeni per / işlemede kullanabilirsin.',
    ],
  },
  {
    id: 'score',
    title: 'Puanlama ve bitiş',
    paragraphs: [
      'Biri elini bitirince diğerlerinin elinde kalan taşlar puan yazar; en düşük puan kazanır.',
      'Gerçek okey elde kalırsa 101; ★ sahte okey okey yüz değeri kadar sayılır.',
      'Tur bittiğinde elini hiç açamamış oyuncu sabit 202 ceza yazar — taşlarını cebe atmış olsa bile.',
      'İşlek taşı (masaya işlenebilir veya okeyin yerini alabilir) yana atmak +101 ceza yazar — açmamış olsan bile.',
      'Oyun 505 puana ulaşana kadar turlar devam eder.',
    ],
  },
  {
    id: 'tips',
    title: 'Bildirimler',
    paragraphs: [
      'Kurulumda «Kural bildirimleri» açıksa, sıranda yapabileceklerin kısa bildirim olarak çıkar; gözden kaçmasın diye.',
      'İstediğin zaman menüden kapatabilir veya masadayken kuralları yeniden okuyabilirsin.',
    ],
  },
];

export type TipId =
  | 'draw'
  | 'open101'
  | 'openExtra'
  | 'attach'
  | 'takeOkey'
  | 'discard'
  | 'starValue'
  | 'react'
  | 'yourTurn';

export interface TipDef {
  id: TipId;
  title: string;
  body: string;
}

export const TIP_DEFS: Record<TipId, TipDef> = {
  yourTurn: {
    id: 'yourTurn',
    title: 'Sıra sende',
    body: 'Süre dolmadan çek → isteğe bağlı aç/işle → bir taş at.',
  },
  draw: {
    id: 'draw',
    title: 'Taş çek',
    body: 'Desteden çek. Yerden yalnızca o taşla 101 açabiliyorsan (veya açtıysan o taşla per indirebiliyorsan) alabilirsin.',
  },
  open101: {
    id: 'open101',
    title: 'Açabilirsin',
    body: 'Perlerin ~101 veya üstü — «Aç» ile ilk açılışı yap.',
  },
  openExtra: {
    id: 'openExtra',
    title: 'Ek per',
    body: 'Açtıktan sonra dizdiğin yeni perleri «Per Aç» ile indirebilirsin.',
  },
  attach: {
    id: 'attach',
    title: 'Taş işle',
    body: '+ işaretli taşları seçip kendi veya rakip açık perlerine işle (dokun veya sürükle).',
  },
  takeOkey: {
    id: 'takeOkey',
    title: 'Okey al',
    body: 'Açık elde «Okey al» — yerine geçen taş sende varsa OK eline gelir.',
  },
  discard: {
    id: 'discard',
    title: 'Taş at',
    body: 'Bir taş seçip «At» veya yere sürükle. + işlek taşı atmak +101 cezadır.',
  },
  starValue: {
    id: 'starValue',
    title: '★ değeri',
    body: 'Yıldız taşa dokun; sahte okeyin bu eldeki değerini görürsün.',
  },
  react: {
    id: 'react',
    title: 'Masa tepkisi',
    body: 'Alttaki emojilerle tepki ver — 3 sn herkesin göreceği şekilde koltuğunda durur.',
  },
};
