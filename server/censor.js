/** Sunucu tarafı tam-kelime sansür (TR + EN). */

const BAD = [
  'amk', 'amq', 'aq', 'a.q', 'mk', 'mq', 'amına', 'amina', 'amınakoyim', 'aminakoyim',
  'amınakoyayım', 'aminakoyayim', 'amcık', 'amcik', 'amık', 'amik', 'orospu', 'orospü',
  'orospuçocuğu', 'orospucocugu', 'oç', 'piç', 'sik', 'sikik', 'siktir',
  'siktirgit', 'siktiret', 'sikeyim', 'sikerim', 'sikiyim', 'yarrak', 'yarak', 'yarrağım',
  'yarragim', 'göt', 'götveren', 'götoş', 'ibne', 'ibiş',
  'pezevenk', 'pezo', 'kahpe', 'sürtük', 'surtuk', 'taşak', 'tasak', 'daşşak', 'dassak',
  'döl', 'gavat', 'puşt', 'pust', 'yavşak', 'yavsak', 'şerefsiz', 'serefsiz', 'götlek',
  'fuck', 'fucking', 'fucked', 'fucker', 'fuckers', 'motherfucker', 'motherfuckers',
  'shit', 'shitty', 'bullshit', 'bitch', 'bitches', 'asshole', 'assholes', 'cunt', 'cunts',
  'dick', 'dicks', 'dickhead', 'pussy', 'bastard', 'bastards', 'whore', 'whores', 'slut',
  'sluts', 'faggot', 'faggots', 'fag', 'nigger', 'niggers', 'nigga', 'niggas', 'cock',
  'cocks', 'cocksucker', 'twat', 'wanker', 'prick', 'retard', 'retarded',
];

const BAD_SET = new Set(BAD.map((w) => w.toLocaleLowerCase('tr-TR')));

export function censorProfanity(text) {
  if (!text) return text;
  return String(text).replace(/[\p{L}\p{N}']+/gu, (token) => {
    const key = token.toLocaleLowerCase('tr-TR');
    if (BAD_SET.has(key)) return '*'.repeat(Math.max(3, token.length));
    return token;
  });
}
