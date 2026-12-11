const {describe, it, test} = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const sgf = require('..')
const iconv = require('../src/iconv-lite')
const jschardet = require('../src/jschardet')
const corpus = require('./encoding-corpus')
const misread = require('./encoding-misread')

// Round-trip cases: take known-correct content, encode it to a legacy charset
// with NO CA[] declaration, then parse it back (the parser has to auto-detect).
// If the encoding is recovered, we get the original text back. To cover a new
// encoding, add a row here -- no fixture file needed.
const roundtrip = [
  {
    name: 'Japanese, Shift-JIS, no CA',
    encoding: 'shift_jis',
    sgf: '(;GM[1]FF[4]EV[第46期棋聖戦]PB[井山裕太]PW[一力遼]C[コミ6目半、白番中押し勝ち];B[pd])',
    expect: {
      EV: '第46期棋聖戦',
      PB: '井山裕太',
      PW: '一力遼',
      C: 'コミ6目半、白番中押し勝ち',
    },
  },
  {
    name: 'Korean, EUC-KR, no CA',
    encoding: 'euc-kr',
    sgf: '(;GM[1]FF[4]EV[제46기 명인전]PB[신진서]PW[박정환]C[흑 불계승];B[pd])',
    expect: {EV: '제46기 명인전', PB: '신진서', PW: '박정환', C: '흑 불계승'},
  },
  {
    name: 'Chinese simplified, GB18030, no CA',
    encoding: 'gb18030',
    sgf: '(;GM[1]FF[4]EV[第25届三星杯]PB[柯洁]PW[党毅飞]C[黑中盘胜];B[pd])',
    expect: {EV: '第25届三星杯', PB: '柯洁', PW: '党毅飞', C: '黑中盘胜'},
  },
  {
    name: 'Chinese traditional, Big5, no CA',
    encoding: 'big5',
    sgf: '(;GM[1]FF[4]EV[第25屆三星盃]PB[柯潔]PW[黨毅飛]C[黑中盤勝];B[pd])',
    expect: {EV: '第25屆三星盃', PB: '柯潔', PW: '黨毅飛', C: '黑中盤勝'},
  },
  {
    name: 'Russian, windows-1251, no CA',
    encoding: 'windows-1251',
    sgf: '(;GM[1]FF[4]PB[Илья Шикшин]PW[Александр Динерштейн]C[Чёрные победили];B[pd])',
    expect: {
      PB: 'Илья Шикшин',
      PW: 'Александр Динерштейн',
      C: 'Чёрные победили',
    },
  },
  {
    // jschardet knows these two; none of the candidates scored here does.
    name: 'Greek, windows-1253, no CA',
    encoding: 'windows-1253',
    sgf: '(;GM[1]FF[4]EV[Πρωτάθλημα Ελλάδας]PB[Γιώργος Παπαδόπουλος]PW[Νίκος Αντωνίου]C[Το μαύρο κερδίζει με εγκατάλειψη.];B[pd])',
    expect: {
      EV: 'Πρωτάθλημα Ελλάδας',
      PB: 'Γιώργος Παπαδόπουλος',
      C: 'Το μαύρο κερδίζει με εγκατάλειψη.',
    },
  },
  {
    name: 'Hebrew, windows-1255, no CA',
    encoding: 'windows-1255',
    sgf: '(;GM[1]FF[4]EV[אליפות ישראל]PB[דוד כהן]PW[יוסי לוי]C[השחור מנצח בפרישה.];B[pd])',
    expect: {EV: 'אליפות ישראל', PB: 'דוד כהן', C: 'השחור מנצח בפרישה.'},
  },
  {
    name: 'UTF-8 with CJK, no CA',
    encoding: 'utf8',
    sgf: '(;GM[1]FF[4]PB[申真谞]PW[井山裕太]C[테스트 комментарий];B[pd])',
    expect: {PB: '申真谞', PW: '井山裕太', C: '테스트 комментарий'},
  },
]

for (let testCase of roundtrip) {
  test(`recovers ${testCase.name}`, () => {
    let buffer = iconv.encode(testCase.sgf, testCase.encoding)
    let root = sgf.parseBuffer(buffer)[0]

    for (let prop in testCase.expect) {
      assert.equal(root.data[prop][0], testCase.expect[prop], prop)
    }
  })
}

test('reads UTF-16 with a byte order mark', () => {
  let text = '(;GM[1]FF[4]PB[井山裕太]PW[신진서]C[Ελληνικά];B[pd])'

  for (let encoding of ['utf-16le', 'utf-16be']) {
    let buffer = iconv.encode(text, encoding, {addBOM: true})
    let data = sgf.parseBuffer(buffer)[0].data

    assert.equal(data.PB[0], '井山裕太', encoding)
    assert.equal(data.C[0], 'Ελληνικά', encoding)
  }
})

test('a declared CA[] takes precedence over auto-detection', () => {
  // The bytes are EUC-KR, and CA says so, even though nothing else marks it.
  let buffer = iconv.encode('(;GM[1]FF[4]CA[EUC-KR]PB[신진서];B[pd])', 'euc-kr')
  assert.equal(sgf.parseBuffer(buffer)[0].data.PB[0], '신진서')
})

test('finds a declared CA[] after a character that ends in a backslash', () => {
  // The second byte of 功 is a backslash in Big5.
  let text = '(;GM[1]PB[Hsu Hao-hung 許皓鋐]C[成功]CA[Big5];B[pd])'
  let buffer = iconv.encode(text, 'big5')

  assert.deepEqual(sgf.parseBuffer(buffer), sgf.parse(text))
})

describe('decodes each game of a collection by its own CA[]', () => {
  // Games are pairs of a charset and the text of the game.
  let encode = (games) =>
    Buffer.concat(games.map(([charset, text]) => iconv.encode(text, charset)))
  let join = (games) => games.map(([_, text]) => text).join('')

  // In Shift-JIS, GBK and Big5 the first three characters have `[`, `\` and `]`
  // as their second byte.
  let texts = {
    'ISO-8859-1': 'café',
    'UTF-8': '日本棋',
    Shift_JIS: 'ー表評棋',
    'EUC-JP': '囲碁戦',
    GBK: '朳誠註棋',
    Big5: '加功設棋',
    'EUC-KR': '바둑판',
    'KOI8-R': 'Шикшин',
  }

  let layouts = {
    first: (charset, text) =>
      `(;CA [${charset}]${text}(;B[aa])(;W[bb]${text}))\n`,
    last: (charset, text) =>
      `(;C[CA[GBK\\]]${text}CA[${charset}](;B[aa])(;W[bb]${text}))\n`,
  }

  for (let [position, layout] of Object.entries(layouts)) {
    it(`with CA[] as the ${position} property`, () => {
      let games = Object.entries(texts).map(([charset, text]) => {
        let comments = [...text].map((x) => `C[${x}\\]\\${x})${x}]`)
        return [charset, layout(charset, comments.join(''))]
      })

      for (let first of games) {
        for (let second of games.filter((x) => x !== first)) {
          let collection = [first, second, first]

          assert.deepEqual(
            sgf.parseBuffer(encode(collection)),
            sgf.parse(join(collection)),
            `${first[0]} and ${second[0]}`,
          )
        }
      }

      assert.deepEqual(
        sgf.tokenizeBuffer(encode(games)),
        sgf.tokenize(join(games)),
      )
    })
  }

  it('or by the first one if it has none', () => {
    let collection = [
      ['UTF-8', '(;C[日本])'],
      ['UTF-8', '(;CA[UTF-8]C[日本])'],
      ['UTF-8', '(;C[日本])'],
      ['Shift_JIS', '(;CA[Shift_JIS]C[日本])'],
      ['UTF-8', '(;C[日本];CA[Shift_JIS])'],
      ['UTF-8', '(;CA[unknown]C[日本])'],
      ['UTF-8', '(;CA[UTF-16]C[日本])'],
    ]

    assert.deepEqual(
      sgf.parseBuffer(encode(collection)),
      sgf.parse(join(collection)),
    )
  })

  it('unless there is a byte order mark or a given encoding', () => {
    let text = '(;CA[UTF-8]C[日本])(;CA[Shift_JIS]C[日本])'
    let trees = sgf.parse(text)

    assert.deepEqual(sgf.parseBuffer(Buffer.from('\ufeff' + text)), trees)
    assert.deepEqual(
      sgf.parseBuffer(Buffer.from(text), {encoding: 'utf8'}),
      trees,
    )
  })
})

describe('reads real collections', () => {
  let collections = path.resolve(__dirname, 'sgf/encoding/collections')
  // Without the ids, which depend on where in a collection a game is.
  let strip = (nodes) =>
    nodes.map(({data, children}) => ({data, children: strip(children)}))

  it('of games written by different programs', () => {
    // 81 problems and games that an app shipped as one file. Seven programs
    // put their name on them, 25 have none; 19 of the games declare UTF-8, the
    // others nothing.
    let games = sgf.parseFile(path.join(collections, 'gome-various.sgf'))
    let programs = new Set(
      games
        .filter(({data}) => data.AP != null)
        .map(({data}) => data.AP[0].split(':')[0]),
    )

    assert.equal(games.length, 81)
    assert.equal(games.filter(({data}) => data.CA != null).length, 19)
    assert.equal(programs.size, 7)
    assert.equal(
      games.filter(({data}) => data.PW != null && data.PW[0] === 'Weiß').length,
      5,
    )
    assert.ok(!JSON.stringify(games.map(({data}) => data)).includes('\ufffd'))
  })

  it('with two declarations in one game, as the first of them', () => {
    // A record from a public collection of professional games: whoever
    // converted it to UTF-8 put a second CA in front of the old one.
    let [game] = sgf.parseFile(
      path.join(collections, 'pgd-two-declarations.sgf'),
    )

    assert.deepEqual(game.data.CA, ['UTF-8', 'gb2312'])
    assert.equal(game.data.EV[0], '2007韩国联赛')
    assert.equal(game.data.US[0], '棋圣道场')
  })

  it('glued together from real records, as it reads each record alone', () => {
    // No collection was found in the wild whose games declare different
    // charsets, so these are made from the real records that declare one.
    let root = path.resolve(__dirname, 'sgf/encoding/real')
    let records = []

    for (let encoding of fs.readdirSync(root)) {
      let directory = path.join(root, encoding)
      if (!fs.statSync(directory).isDirectory()) continue

      for (let name of fs.readdirSync(directory).sort()) {
        if (!name.endsWith('.sgf')) continue

        let buffer = fs.readFileSync(path.join(directory, name))
        let declared = /\bCA\[([^[\]\\]*)\]/.exec(buffer.toString('latin1'))
        let games = sgf.parseBuffer(buffer)

        if (
          declared != null &&
          iconv.encodingExists(declared[1]) &&
          buffer[0] !== 0xef &&
          games.length === 1
        )
          records.push({encoding, name, buffer, games})
      }
    }

    let encodings = new Set(records.map((record) => record.encoding))
    let pairs = 0

    for (let first of records) {
      for (let second of records) {
        if (first.encoding === second.encoding) continue

        assert.deepEqual(
          strip(sgf.parseBuffer(Buffer.concat([first.buffer, second.buffer]))),
          strip([...first.games, ...second.games]),
          `${first.encoding}/${first.name} and ${second.encoding}/${second.name}`,
        )
        pairs++
      }
    }

    assert.ok(encodings.size >= 6)
    assert.ok(pairs > 1000)
  })
})

test('recovers a real Nihon Ki-in Shift-JIS file (Sabaki #1029)', () => {
  // No CA[], Shift-JIS, and too short for jschardet -- the case that used to
  // throw "Encoding not recognized: 'null'".
  let root = sgf.parseFile(
    path.resolve(__dirname, 'sgf/encoding/nihon-kiin.sgf'),
  )[0]

  assert.equal(root.data.PW[0], '党毅飛')
  assert.ok(root.data.TE[0].includes('世界最高棋士決定戦'))
})

test('does not throw when no encoding can be determined', () => {
  // A tiny buffer with a high byte that jschardet reports as null. Previously
  // this crashed in iconv.decode(buffer, null).
  let buffer = Buffer.from([
    0x28, 0x3b, 0x50, 0x42, 0x5b, 0x81, 0x40, 0x5d, 0x29,
  ])
  assert.doesNotThrow(() => sgf.parseBuffer(buffer))
})

test('falls back to windows-1252 when nothing fits', () => {
  // 0x90 on its own is no character in any of the candidates, and windows-1252
  // has none for it either, where latin1 would have a control character.
  let buffer = Buffer.from('(;C[a \x90 b])', 'latin1')

  assert.equal(sgf.parseBuffer(buffer)[0].data.C[0], 'a \ufffd b')
})

describe('UTF-8 that went through windows-1252 and back', () => {
  // Seen in the wild in a large public collection of Fox server records: the
  // five bytes windows-1252 doesn't define have turned into question marks.
  // Those characters are lost, but everything around them has to survive.
  let damage = (text) =>
    Buffer.from(text, 'utf8').map((b) =>
      [0x81, 0x8d, 0x8f, 0x90, 0x9d].includes(b) ? 0x3f : b,
    )

  it('is still read as UTF-8', () => {
    let buffer = damage(
      '(;GM[1]FF[4]SZ[19]GN[第25届三星杯]PB[柯洁]PW[申真谞]BR[九段]WR[九段]KM[6.5];B[pd];W[dp])',
    )
    let root = sgf.parseBuffer(buffer)[0]

    assert.equal(root.data.PW[0], '申真谞')
    assert.equal(root.data.GN[0], '第25届三星\ufffd?\ufffd')
    assert.equal(root.data.PB[0], '柯\ufffd?')
    assert.equal(root.data.BR[0], '\ufffd?段')
    assert.equal(root.data.KM[0], '6.5')
    assert.equal(root.children[0].children[0].data.W[0], 'dp')
  })

  it("doesn't let a value run into the next one", () => {
    // Read as Shift_JIS, the last byte of 胜 takes the bracket after it for
    // its second byte, and the value never ends.
    let buffer = damage(
      '(;GM[1]FF[4]SZ[19]PB[猎豹围棋]PW[白旋风]BR[九段]WR[九段]KM[0];B[pd]C[黑中盘胜])',
    )
    let root = sgf.parseBuffer(buffer)[0]

    assert.deepEqual(Object.keys(root.data), [
      'GM',
      'FF',
      'SZ',
      'PB',
      'PW',
      'BR',
      'WR',
      'KM',
    ])
    assert.equal(root.data.PW[0], '白旋风')
    assert.equal(root.children[0].data.C[0], '黑中盘胜')
  })

  it('goes for a surrogate pair written as two characters too', () => {
    // What Java writes for anything outside the basic plane. Not valid UTF-8,
    // but the rest of the file is.
    let buffer = Buffer.concat([
      Buffer.from('(;GM[1]FF[4]PB[柯洁 '),
      Buffer.from([0xed, 0xa0, 0xbd, 0xed, 0xb8, 0x80]),
      Buffer.from(']PW[申真谞];B[pd])'),
    ])
    let root = sgf.parseBuffer(buffer)[0]

    assert.ok(root.data.PB[0].startsWith('柯洁 '))
    assert.equal(root.data.PW[0], '申真谞')
  })

  it("isn't seen in a question mark after an accented letter", () => {
    let buffer = Buffer.from(
      '(;GM[1]FF[4]PB[Schmidt]PW[Weber]C[Ist das gro\xdf?];B[pd])',
      'latin1',
    )

    assert.equal(sgf.parseBuffer(buffer)[0].data.C[0], 'Ist das groß?')
  })
})

test('reads typographic punctuation in English text as windows-1252', () => {
  // Quotes, dashes and ellipses pasted into a review are often the only high
  // bytes in it. They aren't letters, so no candidate gets a score from them.
  let comment =
    'That’s the vital point — White’s corner is weak… “Tenuki” loses the game.'
  let text = `(;GM[1]FF[4]PB[Black]PW[White]C[${comment}];B[pd])`
  let root = sgf.parseBuffer(iconv.encode(text, 'windows-1252'))[0]

  assert.equal(root.data.C[0], comment)
})

describe('a few non-ASCII characters in text that is otherwise ASCII', () => {
  let parse = (text, encoding) =>
    sgf.parseBuffer(iconv.encode(text, encoding))[0].data

  it('reads Chinese terms in an English review as Chinese', () => {
    let comment =
      'Black sets up the two-star opening (二连星布局) and White takes the last corner. A calm start for both.'

    assert.equal(
      parse(`(;GM[1]FF[4]PB[Black]PW[White]C[${comment}];B[pd])`, 'gbk').C[0],
      comment,
    )
  })

  it('reads a symbol next to a name as Shift_JIS', () => {
    // Each on its own: the first byte of all three is one windows-1252 has no
    // character for.
    for (let name of ['hoshi☆', '＊mari＊', 'suzu♪', 'Kim　Minsu']) {
      assert.equal(parse(`(;GM[1]FF[4]PB[${name}])`, 'shift_jis').PB[0], name)
    }
  })

  it('reads letters next to kanji as Shift_JIS', () => {
    // As windows-1252 this is one word in which the accented letters
    // outnumber the others.
    let data = parse('(;GM[1]FF[4]EV[AlphaGo対柯潔])', 'shift_jis')

    assert.equal(data.EV[0], 'AlphaGo対柯潔')
  })

  it('reads inverted question marks as Spanish, not Polish', () => {
    let comment = '¿Dónde juegas ahora? ¡Aquí! El niño tiene razón.'

    assert.equal(
      parse(`(;GM[1]FF[4]C[${comment}];B[pd])`, 'windows-1252').C[0],
      comment,
    )
  })

  it('reads a doubled accent used as a quotation mark as windows-1252', () => {
    let comment = 'See ``Shape up´´ for more on this kind of move.'

    assert.equal(
      parse(`(;GM[1]FF[4]C[${comment}];B[pd])`, 'windows-1252').C[0],
      comment,
    )
  })
})

describe('Korean with a few other characters in it', () => {
  it('is recognized with a hanja next to a name', () => {
    // 23 hangul and one hanja: all of it is everyday Chinese in GB 2312.
    let text =
      '(;GM[1]FF[4]SZ[19]TE[2024 레전드리그 4라운드]PB[최규병 9단]PW[이상훈(大) 9단]RE[흑 불계승];B[pd];W[dp])'
    let root = sgf.parseBuffer(iconv.encode(text, 'euc-kr'))[0]

    assert.equal(root.data.PW[0], '이상훈(大) 9단')
    assert.equal(root.data.TE[0], '2024 레전드리그 4라운드')
  })

  it('is recognized after an escaped bracket', () => {
    // Chat as servers record it: the text comes after the rank.
    let comment =
      'kim [9d\\]: 안녕하세요, 잘 부탁드립니다. 좋은 대국이었습니다.'
    let text = `(;GM[1]FF[4]PB[kim]PW[lee];B[pd]C[${comment}])`
    let root = sgf.parseBuffer(iconv.encode(text, 'euc-kr'))[0]

    assert.equal(
      root.children[0].data.C[0],
      'kim [9d]: 안녕하세요, 잘 부탁드립니다. 좋은 대국이었습니다.',
    )
  })

  it('is recognized in a long commentary with a misspelt syllable', () => {
    // 됬 isn't in KS X 1001, only in the cp949 extension. One of them is
    // enough for jschardet to rule Korean out.
    let comment =
      '흑이 우상귀에서 실리를 차지하고 백은 중앙에 두터움을 쌓았습니다. ' +
      '좌변 접전에서 백이 주도권을 잡았지만 흑도 침착하게 받아서 형세는 팽팽합니다. ' +
      '하변 패싸움이 승부처가 됬고 흑이 팻감 부족으로 물러나면서 백이 조금 앞서게 되었습니다. ' +
      '끝내기에서 백이 정확하게 마무리하여 반집 차이로 이겼습니다.'
    let text = `(;GM[1]FF[4]SZ[19]PB[신진서]PW[박정환]C[${comment}];B[pd];W[dp])`
    let root = sgf.parseBuffer(iconv.encode(text, 'cp949'))[0]

    assert.equal(root.data.C[0], comment)
    assert.equal(root.data.PB[0], '신진서')
  })
})

describe('reads real game records in their encoding', () => {
  // sgf/encoding/real/<encoding>/ holds excerpts of game records found in the
  // wild (see the README there). Each has to parse as it does when the
  // encoding of its directory is given: the one it declares in CA, whatever
  // its text looks like, or else the one it is really in. The exceptions are
  // in encoding-misread.js.
  let root = path.resolve(__dirname, 'sgf/encoding/real')
  let known = Object.values(misread).flat()
  let encodings = fs
    .readdirSync(root)
    .filter((name) => fs.statSync(path.join(root, name)).isDirectory())

  it('lists only files that exist as misread', () => {
    for (let name of known)
      assert.ok(fs.existsSync(path.join(root, name)), name)
    assert.equal(new Set(known).size, known.length)
  })

  for (let encoding of encodings) {
    it(encoding, () => {
      let files = fs
        .readdirSync(path.join(root, encoding))
        .filter((name) => name.endsWith('.sgf'))
        .sort()
      let wrong = files.filter((name) => {
        let buffer = fs.readFileSync(path.join(root, encoding, name))
        let expected = sgf.parseBuffer(buffer, {encoding})

        try {
          assert.deepEqual(sgf.parseBuffer(buffer), expected)
          return false
        } catch (err) {
          return true
        }
      })

      assert.ok(files.length > 0)
      assert.deepEqual(
        wrong.map((name) => `${encoding}/${name}`),
        known.filter((name) => name.startsWith(`${encoding}/`)).sort(),
      )
    })
  }
})

describe('recovers the encoding of game records without CA[]', () => {
  // How many records are read back correctly, out of every name in the corpus
  // paired with another one: with the names alone, with an event, and with an
  // event and a result. These are floors: raise them when detection improves.
  let floors = {
    shift_jis: [58, 58, 58],
    // Kanji-only EUC-JP is valid GB 2312 as well. jschardet's statistics break
    // the tie, so leave some room for them to change.
    'euc-jp': [10, 40, 50],
    // 古力 against 孔杰 happens to be four hangul syllables in EUC-KR.
    gb18030: [59, 60, 60],
    big5: [60, 60, 60],
    'euc-kr': [60, 60, 60],
    // One pair of names is windows-1255 to jschardet, with confidence.
    'windows-1251': [39, 40, 40],
    'koi8-r': [40, 40, 40],
    'windows-1252': [28, 25, 22],
    // Czech and Slovak letters are letters in windows-1252 too.
    'windows-1250': [15, 9, 9],
  }

  for (let [language, {encodings, names, events, results}] of Object.entries(
    corpus,
  )) {
    for (let encoding of encodings) {
      it(`${language}, ${encoding}`, () => {
        let recovered = [0, 0, 0]

        for (let [i, name] of names.entries()) {
          let records = [{PB: name, PW: names[(i * 7 + 3) % names.length]}]

          records.push({...records[0], EV: events[i % events.length]})
          records.push({...records[1], RE: results[i % results.length]})

          for (let [kind, record] of records.entries()) {
            let properties = Object.entries(record)
              .map(([id, value]) => `${id}[${value}]`)
              .join('')
            let text = `(;GM[1]FF[4]SZ[19]${properties};B[pd];W[dp])`
            let buffer = iconv.encode(text, encoding)

            // Not every name can be written in every encoding.
            if (iconv.decode(buffer, encoding) !== text) continue

            let {data} = sgf.parseBuffer(buffer)[0]

            if (Object.keys(record).every((id) => data[id][0] === record[id]))
              recovered[kind]++
          }
        }

        for (let [kind, floor] of floors[encoding].entries()) {
          assert.ok(
            recovered[kind] >= floor,
            `recovered ${recovered[kind]}, expected at least ${floor}`,
          )
        }
      })
    }
  }
})

test('bases the guess on the start of a large file', () => {
  let comment = '黑棋在右上角占据实地，白棋选择在中央构筑厚势。'.repeat(40)
  let game = `(;GM[1]FF[4]PB[柯洁]PW[申真谞];B[pd]C[${comment}])`
  let buffer = iconv.encode(game.repeat(300), 'gbk')
  let seen = []
  let detectAll = jschardet.detectAll

  jschardet.detectAll = (sample, ...args) => {
    seen.push(sample.length)
    return detectAll(sample, ...args)
  }

  try {
    assert.equal(sgf.parseBuffer(buffer)[0].data.PB[0], '柯洁')
  } finally {
    jschardet.detectAll = detectAll
  }

  assert.ok(seen.length > 0)
  assert.ok(seen.every((length) => length < buffer.length / 10))
})

test('guesses an encoding for any bytes', () => {
  let seed = 1
  let random = (n) => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) % n

  for (let i = 0; i < 2000; i++) {
    let buffer = Buffer.from(
      [...Array(random(80))].map(
        () => [0x5b + random(3), 0x80 + random(0x80), random(0x80)][random(3)],
      ),
    )

    assert.doesNotThrow(() => sgf.tokenizeBuffer(buffer))
  }
})
