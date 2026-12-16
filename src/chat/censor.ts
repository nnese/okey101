/**
 * Tam kelime (whole-word) sansür — alt dizgiye dokunmaz.
 * Örn. "amk" → "***", "samancı" / "classic" dokunulmaz.
 */

const TR_EN_BAD: string[] = [
  // Türkçe
  'amk',
  'amq',
  'aq',
  'a.q',
  'mk',
  'mq',
  'amına',
  'amina',
  'amınakoyim',
  'aminakoyim',
  'amınakoyayım',
  'aminakoyayim',
  'amcık',
  'amcik',
  'amık',
  'amik',
  'orospu',
  'orospü',
  'orospuçocuğu',
  'orospucocugu',
  'oç',
  'piç',
  'sik',
  'sikik',
  'siktir',
  'siktirgit',
  'siktiret',
  'sikeyim',
  'sikerim',
  'sikiyim',
  'yarrak',
  'yarak',
  'yarrağım',
  'yarragim',
  'göt',
  'götveren',
  'götoş',
  'ibne',
  'ibiş',
  'pezevenk',
  'pezo',
  'kahpe',
  'sürtük',
  'surtuk',
  'taşak',
  'tasak',
  'daşşak',
  'dassak',
  'döl',
  'gavat',
  'puşt',
  'pust',
  'yavşak',
  'yavsak',
  'şerefsiz',
  'serefsiz',
  'götlek',
  // İngilizce
  'fuck',
  'fucking',
  'fucked',
  'fucker',
  'fuckers',
  'motherfucker',
  'motherfuckers',
  'shit',
  'shitty',
  'bullshit',
  'bitch',
  'bitches',
  'asshole',
  'assholes',
  'cunt',
  'cunts',
  'dick',
  'dicks',
  'dickhead',
  'pussy',
  'bastard',
  'bastards',
  'whore',
  'whores',
  'slut',
  'sluts',
  'faggot',
  'faggots',
  'fag',
  'nigger',
  'niggers',
  'nigga',
  'niggas',
  'cock',
  'cocks',
  'cocksucker',
  'twat',
  'wanker',
  'prick',
  'retard',
  'retarded',
];

const BAD_SET = new Set(
  TR_EN_BAD.map((w) => w.toLocaleLowerCase('tr-TR')),
);

function normalizeToken(token: string): string {
  return token.toLocaleLowerCase('tr-TR');
}

function stars(len: number): string {
  return '*'.repeat(Math.max(3, len));
}

/** Metindeki küfürleri yalnızca tam kelime olarak *** ile değiştirir. */
export function censorProfanity(text: string): string {
  if (!text) return text;
  // Harf/rakam dizilerini kelime kabul et; noktalama ve boşluk korunur
  return text.replace(/[\p{L}\p{N}']+/gu, (token) => {
    const key = normalizeToken(token);
    if (BAD_SET.has(key)) return stars(token.length);
    // a.q gibi noktalı kısaltmalar ayrı token olmayabilir — ham metinde de bak
    return token;
  });
}
