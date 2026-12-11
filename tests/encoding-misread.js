// The real game records in sgf/encoding/real that are misread, and why.
// encoding.test.js fails when a file that isn't listed here is misread, and
// when one that is listed is read correctly: this list only gets shorter.
module.exports = {
  // A declared CA is taken at its word. MultiGo writes CA[Windows-1252]
  // whatever the text is in, the Go Teaching Ladder put CA[UTF-8] on its whole
  // archive, and some files were converted to UTF-8 without touching CA.
  'declares an encoding the text is not in': [
    'big5/l19-8965.sgf',
    'euc-kr/l19-6656.sgf',
    'gb18030/l19-8598.sgf',
    'gb18030/l19-8646.sgf',
    'shift_jis/gh-gtl-annotations-caUTF8_2196.sgf',
    'shift_jis/l19-7908.sgf',
    'shift_jis/l19-7911.sgf',
    'shift_jis/l19-7912.sgf',
    'shift_jis/l19-7913.sgf',
    'utf8/gh-gtl-annotations-caSJIS_2623.sgf',
    'utf8/gh-yamanetoshi-sgf-sharing-2015-12-30-RI-KE.sgf',
    'utf8/l19-3930.sgf',
    'utf8/l19-3933.sgf',
    'windows-1251/ia-weiqi-ru-files_Shalcker-Erno-sdhobbit.sgf',
    'windows-1251/ia-weiqi-ru-master_files_BAM0-3d-w--tsujigiri-4d-b-.sgf',
    'windows-1251/ia-weiqi-ru-master_files_CycaHuH---w--kaleopa-5d-b-.sgf',
    'windows-1251/ia-weiqi-ru-master_files_GromovoyLI---w--XATXOP-1d-b-.sgf',
    'windows-1252/gh-gtl-annotations-caUTF8_1749.sgf',
    'windows-1252/gh-gtl-annotations-caUTF8_2104.sgf',
    'windows-1252/gh-gtl-annotations-caUTF8_3029.sgf',
    'windows-1252/gh-gtl-annotations-caUTF8_3172.sgf',
    'windows-1252/gh-gtl-annotations-caUTF8_3759.sgf',
    'windows-1252/gh-gtl-annotations-caUTF8_4069.sgf',
    'windows-1252/gh-gtl-annotations-caUTF8_4305.sgf',
    'windows-1252/gh-gtl-annotations-caUTF8_5003.sgf',
    'windows-1252/gh-gtl-annotations-caUTF8_5117.sgf',
    'windows-1252/gh-gtl-annotations-caUTF8_6530.sgf',
  ],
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
