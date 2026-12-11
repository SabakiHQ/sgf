// The real game records in sgf/encoding/real that are misread, and why.
// encoding.test.js fails when a file that isn't listed here is misread, and
// when one that is listed is read correctly: this list only gets shorter.
module.exports = {
  'nine hanja among 23 hangul, taken for GB 18030': [
    'euc-kr/cyberoro-200711_071107-younggu.sgf',
  ],
  'an all-caps Cyrillic name that is four hangul syllables as well': [
    'windows-1251/dgs-dgs-1032777.sgf',
    'windows-1251/dgs-dgs-1075777.sgf',
    'windows-1251/dgs-dgs-1247777.sgf',
  ],
  'hangul with bytes missing': ['euc-kr/gh-gtl-annotations-noca_1143.sgf'],
  'two full-width characters in English text': [
    'gb18030/gh-gtl-annotations-noca_1496.sgf',
  ],
  'UTF-8 with most of its characters cut short': [
    'utf8/gh-goproblems-15534.sgf',
  ],
}
