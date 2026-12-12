const iconv = require('./iconv-lite')

// Decodes a collection whose games declare different charsets. The games have
// to be told apart before their text is decoded, and that takes care: in
// Shift-JIS, GBK and Big5 the second byte of a character can be a `\` or `]`.

// Everything in the undecoded buffer that looks like a CA property.
function findDeclarations(buffer) {
  let matches = iconv
    .decode(buffer, 'latin1')
    .matchAll(/\b(CA\s*)\[([^[\]\\]*)\]/g)

  return Array.from(matches, (match) => ({
    charset: match[2],
    index: match.index + match[1].length,
  }))
}

// Whether the `\` or `]` at the given index is the second byte of a character.
function isTrailByte(buffer, index, encoding) {
  let start = index

  // It can only belong to the high bytes right in front of it. What they decode
  // to shows if it does.
  while (buffer[start - 1] >= 0x80) start--

  return (
    start < index &&
    !iconv
      .decode(buffer.subarray(start, index + 1), encoding)
      .endsWith(String.fromCharCode(buffer[index]))
  )
}

// The end of the game that starts at the given index. If there is no such
// declaration in its root node, the result is null.
function findGameEnd(buffer, start, encoding, declaration = null) {
  let found = declaration == null
  let inValue = false
  let depth = 0
  let nodes = 0

  for (let i = start; i < buffer.length; i++) {
    let char = String.fromCharCode(buffer[i])

    if (inValue) {
      if (
        (char === '\\' || char === ']') &&
        !isTrailByte(buffer, i, encoding)
      ) {
        if (char === '\\') i++
        else inValue = false
      }
    } else if (char === '[') {
      inValue = true
      found = found || i === declaration.index
    } else if (char === ';') {
      if (++nodes > 1 && !found) return null
    } else if (char === '(') {
      depth++
    } else if (char === ')') {
      if (--depth <= 0) return found ? i + 1 : null
    }
  }

  return found ? buffer.length : null
}

// Games that don't declare a charset are decoded with the given encoding.
exports.decodeGames = function (buffer, defaultEncoding) {
  let declarations = findDeclarations(buffer)
  let charsets = new Set(declarations.map(({charset}) => charset))

  // A byte order mark is about the buffer as a whole.
  let hasBom = buffer[0] === 0xef && buffer[1] === 0xbb && buffer[2] === 0xbf

  if (hasBom || charsets.size <= 1) return iconv.decode(buffer, defaultEncoding)

  // A bracket is a single byte here, so whatever says UTF-16 is wrong.
  declarations = declarations.filter(
    ({charset}) =>
      iconv.encodingExists(charset) && iconv.encode('[', charset).length === 1,
  )

  let contents = ''
  let start = 0
  let next = 0

  while (start < buffer.length) {
    while (next < declarations.length && declarations[next].index < start)
      next++

    // Is the next declaration part of this game? Text in front of it is in the
    // same charset, so the game has to be read with that one to find out.
    let declaration = declarations[next]
    let encoding = declaration != null ? declaration.charset : defaultEncoding
    let end = findGameEnd(buffer, start, encoding, declaration)

    if (end == null) {
      encoding = defaultEncoding
      end = findGameEnd(buffer, start, encoding)
    }

    contents += iconv.decode(buffer.subarray(start, end), encoding)
    start = end
  }

  return contents
}
