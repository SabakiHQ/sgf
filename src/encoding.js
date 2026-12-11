const iconv = require('./iconv-lite')
const jschardet = require('./jschardet')

// Guesses the encoding of a file that doesn't declare one. A kifu often has no
// more non-ASCII text than two names, far too little for statistics, so each
// candidate is judged on the bytes themselves: do they form valid characters in
// that encoding, and do those fall into the ranges it keeps its everyday
// characters in?

const jschardetConfidenceThreshold = 0.85
const sampleSize = 10000
const tieMargin = 0.05

const weights = {
  common: 1,
  kana: 1,
  uncommon: 0.5,
  symbol: 0.1,
  halfwidth: -0.5,
  rare: -1,
  invalid: -3,
}

const between = (x, a, b) => x >= a && x <= b
const isAsciiLetter = (b) => between(b, 0x41, 0x5a) || between(b, 0x61, 0x7a)

// Each reader returns [length, kind] for the character that starts with the
// high byte at index i. The ranges follow the layout of the character sets:
// level 1 and level 2 kanji of JIS X 0208, level 1 and 2 hanzi of GB 2312, the
// frequent and less frequent blocks of Big5, hangul and hanja of KS X 1001.
const readers = {
  shift_jis(bytes, i) {
    let b = bytes[i]
    let t = bytes[i + 1]

    if (between(b, 0xa1, 0xdf)) return [1, 'halfwidth']
    if (!between(b, 0x81, 0x9f) && !between(b, 0xe0, 0xfc))
      return [1, 'invalid']
    if (t == null || !(between(t, 0x40, 0x7e) || between(t, 0x80, 0xfc)))
      return [1, 'invalid']

    if (b === 0x81) return [2, 'symbol']
    if (b === 0x82) return [2, between(t, 0x9f, 0xf1) ? 'kana' : 'symbol']
    if (b === 0x83) return [2, between(t, 0x40, 0x96) ? 'kana' : 'symbol']
    if (b === 0x84 || b === 0x87) return [2, 'symbol']
    if (b === 0x88) return [2, t >= 0x9f ? 'common' : 'invalid']
    if (between(b, 0x89, 0x97)) return [2, 'common']
    if (b === 0x98)
      return [2, t <= 0x72 ? 'common' : t >= 0x9f ? 'uncommon' : 'invalid']
    if (between(b, 0x99, 0x9f) || between(b, 0xe0, 0xe9)) return [2, 'uncommon']
    if (b === 0xea) return [2, t <= 0xa4 ? 'uncommon' : 'invalid']
    if (b === 0xed || b === 0xee || between(b, 0xfa, 0xfc)) return [2, 'rare']

    return [2, 'invalid']
  },

  'euc-jp'(bytes, i) {
    let b = bytes[i]
    let t = bytes[i + 1]

    if (b === 0x8e)
      return between(t, 0xa1, 0xdf) ? [2, 'halfwidth'] : [1, 'invalid']
    if (b === 0x8f) {
      return between(t, 0xa1, 0xfe) && between(bytes[i + 2], 0xa1, 0xfe)
        ? [3, 'rare']
        : [1, 'invalid']
    }
    if (!between(b, 0xa1, 0xfe) || !between(t, 0xa1, 0xfe))
      return [1, 'invalid']

    if (between(b, 0xa1, 0xa3)) return [2, 'symbol']
    if (b === 0xa4) return [2, t <= 0xf3 ? 'kana' : 'invalid']
    if (b === 0xa5) return [2, t <= 0xf6 ? 'kana' : 'invalid']
    if (between(b, 0xa6, 0xa8) || b === 0xad) return [2, 'symbol']
    if (between(b, 0xb0, 0xce)) return [2, 'common']
    if (b === 0xcf) return [2, t <= 0xd3 ? 'common' : 'invalid']
    if (between(b, 0xd0, 0xf3)) return [2, 'uncommon']
    if (b === 0xf4) return [2, t <= 0xa6 ? 'uncommon' : 'invalid']

    return [2, 'invalid']
  },

  gb18030(bytes, i) {
    let b = bytes[i]
    let t = bytes[i + 1]

    if (!between(b, 0x81, 0xfe) || t == null) return [1, 'invalid']
    if (between(t, 0x30, 0x39)) {
      return between(bytes[i + 2], 0x81, 0xfe) &&
        between(bytes[i + 3], 0x30, 0x39)
        ? [4, 'rare']
        : [1, 'invalid']
    }
    if (!(between(t, 0x40, 0x7e) || between(t, 0x80, 0xfe)))
      return [1, 'invalid']

    if (t >= 0xa1) {
      if (between(b, 0xa1, 0xa9)) return [2, 'symbol']
      if (between(b, 0xb0, 0xd6)) return [2, 'common']
      if (b === 0xd7) return [2, t <= 0xf9 ? 'common' : 'invalid']
      if (between(b, 0xd8, 0xf7)) return [2, 'uncommon']
    }

    return [2, 'rare']
  },

  big5(bytes, i) {
    let b = bytes[i]
    let t = bytes[i + 1]

    if (!between(b, 0x81, 0xfe)) return [1, 'invalid']
    if (t == null || !(between(t, 0x40, 0x7e) || between(t, 0xa1, 0xfe)))
      return [1, 'invalid']

    if (between(b, 0xa1, 0xa3)) return [2, 'symbol']
    if (between(b, 0xa4, 0xc5)) return [2, 'common']
    if (b === 0xc6) return [2, t <= 0x7e ? 'common' : 'rare']
    if (between(b, 0xc9, 0xf8)) return [2, 'uncommon']
    if (b === 0xf9) return [2, t <= 0xd5 ? 'uncommon' : 'rare']

    return [2, 'rare']
  },

  'euc-kr'(bytes, i) {
    let b = bytes[i]
    let t = bytes[i + 1]

    if (!between(b, 0x81, 0xfe) || t == null) return [1, 'invalid']

    if (b >= 0xa1 && between(t, 0xa1, 0xfe)) {
      if (between(b, 0xb0, 0xc8)) return [2, 'common']
      if (between(b, 0xca, 0xfd)) return [2, 'uncommon']
      if (between(b, 0xa1, 0xac)) return [2, 'symbol']

      return [2, 'invalid']
    }

    // Syllables only the cp949 extension has.
    if (
      b <= 0xc6 &&
      (between(t, 0x41, 0x5a) ||
        between(t, 0x61, 0x7a) ||
        between(t, 0x81, 0xfe))
    )
      return [2, 'rare']

    return [1, 'invalid']
  },
}

// Finds the property values that contain high bytes. `read` says how long the
// character at a high byte is, so that a trail byte that happens to be `]` or
// `\` doesn't end the value. Returns their [start, end] ranges and how many
// characters of each kind they hold.
function scanValues(buffer, read) {
  let counts = {}
  let ranges = []
  let characters = 0
  let pending = null
  let start = -1
  let i = 0

  let finishValue = () => {
    let kinds = Object.keys(pending)

    if (kinds.length > 0) {
      for (let kind of kinds) counts[kind] = (counts[kind] || 0) + pending[kind]
      ranges.push([start, i])
    }

    start = -1
  }

  // More text than this doesn't change the picture, it only takes time.
  while (i < buffer.length && characters < sampleSize) {
    let b = buffer[i]

    if (start < 0) {
      if (b === 0x5b) {
        start = i + 1
        pending = {}
      }

      i++
    } else if (b === 0x5c) {
      i += buffer[i + 1] < 0x80 ? 2 : 1
    } else if (b === 0x5d) {
      finishValue()
      i++
    } else if (b >= 0x80) {
      let [length, kind] = read(buffer, i)

      pending[kind] = (pending[kind] || 0) + 1
      characters++
      i += length
    } else {
      i++
    }
  }

  if (start >= 0) finishValue()

  return {counts, ranges}
}

function scoreMultiByte(buffer, read, western) {
  let {counts, ranges} = scanValues(buffer, read)
  let characters = 0
  let total = 0

  for (let kind in counts) {
    characters += counts[kind]
    total += counts[kind] * weights[kind]
  }

  if (characters === 0) return null

  let score = total / characters
  let asciiLetters = 0

  for (let [start, end] of ranges) {
    for (let i = start; i < end; i++) {
      if (isAsciiLetter(buffer[i])) asciiLetters++
    }
  }

  // Text in these scripts consists mostly of their characters. A few of them
  // among many Latin letters are more likely accented letters or punctuation
  // taken for lead bytes, as long as the bytes make sense read that way.
  if (characters < asciiLetters / 2 && western != null && western >= 0)
    return score - 1

  // Hangul and nothing else is what Korean looks like, and what Chinese or
  // Japanese only look like by accident. A long text may have the odd hanja
  // or damaged byte in it.
  if (read === readers['euc-kr']) {
    let other = characters - (counts.common || 0) - (counts.symbol || 0)

    if (other <= characters / 100) score += 0.1
  }

  return score
}

// A single-byte encoding accepts any byte, so it is judged by the words it
// produces. `classify` returns 'upper', 'lower' or null for a high byte, and
// `kindOf` says what a high byte that is no letter counts as.
function scoreWords(buffer, classify, isPlausible, kindOf = () => 'rare') {
  let {ranges} = scanValues(buffer, () => [1, 'common'])
  let characters = 0
  let total = 0

  for (let [start, end] of ranges) {
    for (let i = start; i < end;) {
      let word = {letters: 0, ascii: 0, longestRun: 0, inverted: false}
      let run = 0
      let previous = null
      let j = i

      for (; j < end; j++) {
        let b = buffer[j]
        let kind = b >= 0x80 ? classify(b) : null

        if (kind != null) {
          word.letters++
          word.longestRun = Math.max(word.longestRun, ++run)
          if (kind === 'upper' && previous === 'lower') word.inverted = true
        } else if (isAsciiLetter(b)) {
          word.ascii++
          run = 0
          if (previous === 'lower' && b <= 0x5a) word.inverted = true
        } else {
          break
        }

        previous = kind
      }

      if (j === i) {
        if (buffer[i] >= 0x80) {
          characters++
          total += weights[kindOf(buffer[i])]
        }

        i++
      } else {
        characters += word.letters
        total +=
          word.letters * (isPlausible(word) ? weights.common : weights.rare)
        i = j
      }
    }
  }

  return characters === 0 ? null : total / characters
}

const cyrillic = (upper, lower) => (buffer) =>
  scoreWords(
    buffer,
    (b) => (upper(b) ? 'upper' : lower(b) ? 'lower' : null),
    // Not glued to Latin letters, no capital after a small letter.
    (word) => word.ascii === 0 && !word.inverted,
  )

// `upper` and `lower` list the letters below C0, `unused` the bytes the
// encoding has no character for.
const latin = (upper, lower, unused) => (buffer) =>
  scoreWords(
    buffer,
    (b) =>
      upper.includes(b) || (between(b, 0xc0, 0xde) && b !== 0xd7)
        ? 'upper'
        : lower.includes(b) || (b >= 0xdf && b !== 0xf7)
          ? 'lower'
          : null,
    // Accented letters come one or two at a time, in words otherwise ASCII,
    // and no capital follows a small one.
    (word) =>
      word.longestRun <= 2 &&
      word.ascii > 0 &&
      word.letters <= Math.max(2, word.ascii) &&
      !word.inverted,
    // Quotes, dashes, currency and the like are at home in Western text.
    (b) => (unused.includes(b) ? 'invalid' : 'symbol'),
  )

const windows1252 = latin(
  [0x8a, 0x8c, 0x8e, 0x9f],
  [0x9a, 0x9c, 0x9e],
  [0x81, 0x8d, 0x8f, 0x90, 0x9d],
)

// In order of preference when the scores are equal.
const multiByte = (encoding) => (buffer, western) =>
  scoreMultiByte(buffer, readers[encoding], western)

const candidates = [
  ['shift_jis', multiByte('shift_jis')],
  ['gb18030', multiByte('gb18030')],
  ['big5', multiByte('big5')],
  ['euc-jp', multiByte('euc-jp')],
  ['euc-kr', multiByte('euc-kr')],
  [
    'windows-1251',
    cyrillic(
      (b) => between(b, 0xc0, 0xdf) || b === 0xa8,
      (b) => between(b, 0xe0, 0xff) || b === 0xb8,
    ),
  ],
  [
    'koi8-r',
    cyrillic(
      (b) => between(b, 0xe0, 0xff) || b === 0xb3,
      (b) => between(b, 0xc0, 0xdf) || b === 0xa3,
    ),
  ],
  ['windows-1252', (buffer, western) => western],
  [
    'windows-1250',
    latin(
      [0x8a, 0x8c, 0x8d, 0x8e, 0x8f, 0xa3, 0xa5, 0xaa, 0xaf, 0xbc],
      [0x9a, 0x9c, 0x9d, 0x9e, 0x9f, 0xb3, 0xb9, 0xba, 0xbe, 0xbf],
      [0x81, 0x83, 0x88, 0x90, 0x98],
    ),
  ],
]

const latinEncodings = ['windows-1252', 'windows-1250']

// jschardet's name for a candidate, where it differs.
const normalize = (encoding) =>
  ({gb2312: 'gb18030'})[encoding.toLowerCase()] || encoding.toLowerCase()

function isValidUtf8(buffer) {
  try {
    new TextDecoder('utf-8', {fatal: true}).decode(buffer)
    return true
  } catch (err) {
    return false
  }
}

// Whether the bytes have the structure of UTF-8, counting a `?` where a
// continuation byte should be: UTF-8 that went through windows-1252 and back
// has one in place of each of the five bytes that encoding doesn't define.
// Most characters have to be intact.
function isDamagedUtf8(buffer) {
  let intact = 0
  let damaged = 0

  for (let i = 0; i < buffer.length;) {
    let b = buffer[i]

    if (b < 0x80) {
      i++
      continue
    }

    let length = between(b, 0xc2, 0xdf)
      ? 2
      : between(b, 0xe0, 0xef)
        ? 3
        : between(b, 0xf0, 0xf4)
          ? 4
          : 0
    let replaced = 0

    if (length === 0) return false

    for (let k = 1; k < length; k++) {
      let t = buffer[i + k]

      if (t === 0x3f) replaced++
      else if (t == null || (t & 0xc0) !== 0x80) return false
    }

    if (replaced > 0) damaged++
    else intact++

    i += length
  }

  return intact > damaged
}

exports.guessEncoding = function (buffer) {
  // UTF-8 is self-validating: valid UTF-8 bytes are almost never anything else.
  if (isValidUtf8(buffer) || isDamagedUtf8(buffer)) return 'utf8'

  let detected = jschardet.detect(buffer)
  let known =
    detected.encoding != null &&
    iconv.encodingExists(detected.encoding) &&
    normalize(detected.encoding)

  // UTF-16 and UTF-32 are recognized by their byte order mark.
  if (known && /^utf-(16|32)/.test(known)) return detected.encoding

  let western = windows1252(buffer)
  let scores = candidates
    .filter(([encoding]) => iconv.encodingExists(encoding))
    .map(([encoding, score]) => ({encoding, score: score(buffer, western)}))
    .filter((x) => x.score != null)

  let top = Math.max(...scores.map((x) => x.score))
  let tied = scores.filter((x) => x.score > top - tieMargin)
  let best = scores.find((x) => x.score > top - 1e-9)

  // For the candidates above, jschardet's verdict on a short file is often
  // confidently wrong; for the encodings only it knows, it's all there is.
  // Accented Latin is the exception: it takes that for all sorts of things.
  if (
    known &&
    detected.confidence >= jschardetConfidenceThreshold &&
    !candidates.some(([encoding]) => encoding === known) &&
    !(
      best != null &&
      best.score > 0.9 &&
      latinEncodings.includes(best.encoding)
    )
  )
    return detected.encoding

  if (tied.length > 1) {
    // The same bytes, about equally plausible in several encodings (kanji-only
    // EUC-JP is valid GB 2312, and so is Korean with a hanja in it). Only
    // statistics can tell these apart, so let jschardet decide if it clearly
    // prefers one of them.
    let guesses =
      jschardet.detectAll != null ? jschardet.detectAll(buffer) : [detected]
    let confidence = ({encoding}) =>
      Math.max(
        0,
        ...guesses
          .filter(
            (x) => x.encoding != null && normalize(x.encoding) === encoding,
          )
          .map((x) => x.confidence || 0),
      )
    let ranked = tied.slice().sort((x, y) => confidence(y) - confidence(x))

    if (confidence(ranked[0]) - confidence(ranked[1]) >= 0.1) best = ranked[0]
  }

  // No text to judge by.
  if (
    best == null &&
    known &&
    detected.confidence >= jschardetConfidenceThreshold
  )
    return detected.encoding

  // Never throw: windows-1252 decodes any byte. Unlike latin1 it has the quotes
  // and dashes of Western text where that has control characters.
  return best != null && best.score > 0 ? best.encoding : 'windows-1252'
}
