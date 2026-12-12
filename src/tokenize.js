const {createTokenizer, regexRule} = require('doken')
const iconv = require('./iconv-lite')
const {decodeGames} = require('./decode')
const {guessEncoding} = require('./encoding')
const {unescapeString} = require('./helper')

const _tokenize = createTokenizer({
  rules: [
    regexRule('_whitespace', /\s+/y, {lineBreaks: true}),
    regexRule('parenthesis', /(\(|\))/y),
    regexRule('semicolon', /;/y),
    regexRule('prop_ident', /[A-Za-z]+/y),
    regexRule('c_value_type', /\[([^\\\]]|\\[^])*\]/y, {lineBreaks: true}),
    {
      type: 'invalid',
      match: (input, position) => ({length: 1}),
    },
  ],
})

exports.tokenizeIter = function* (contents) {
  for (let token of _tokenize(contents)) {
    token.progress = token.pos / Math.max(contents.length - 1, 1)
    delete token.length

    yield token
  }
}

// The value of the first CA[] property, read losslessly (latin1 preserves every
// byte, and CA and its value are ASCII), or null.
function findCharsetProperty(buffer) {
  let contents = iconv.decode(buffer, 'latin1')
  let lastToken = null

  for (let token of exports.tokenizeIter(contents)) {
    if (
      token.type === 'c_value_type' &&
      lastToken != null &&
      lastToken.type === 'prop_ident' &&
      lastToken.value === 'CA'
    ) {
      return unescapeString(token.value.slice(1, -1))
    }

    lastToken = token
  }

  return null
}

function detectEncoding(buffer) {
  // A declared charset wins -- it's the author's own statement of intent.
  let charset = findCharsetProperty(buffer)
  if (charset != null && iconv.encodingExists(charset)) return charset

  return guessEncoding(buffer)
}

exports.tokenizeBufferIter = function* (buffer, {encoding = null} = {}) {
  yield* exports.tokenizeIter(
    encoding != null
      ? iconv.decode(buffer, encoding)
      : decodeGames(buffer, detectEncoding(buffer)),
  )
}

exports.tokenize = (contents) => [...exports.tokenizeIter(contents)]

exports.tokenizeBuffer = (buffer, opts) => [
  ...exports.tokenizeBufferIter(buffer, opts),
]
