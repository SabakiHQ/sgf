const {describe, it} = require('node:test')
const assert = require('node:assert/strict')
const sgf = require('..')

describe('parseDates', () => {
  it('should parse comma-separated dates', () => {
    assert.deepEqual(sgf.parseDates('1996-12-27,1997-01-03'), [
      [1996, 12, 27],
      [1997, 1, 3],
    ])
  })
  it('should be able to handle empty strings', () => {
    assert.deepEqual(sgf.parseDates(''), [])
  })
  it('should ignore surrounding whitespace', () => {
    assert.deepEqual(sgf.parseDates(' 1996-05-06\n'), [[1996, 5, 6]])
    assert.deepEqual(sgf.parseDates('  '), [])
  })
  it('should handle short-hand notation', () => {
    assert.deepEqual(sgf.parseDates('1996-05,06'), [
      [1996, 5],
      [1996, 6],
    ])
    assert.deepEqual(sgf.parseDates('1996-05,06-01'), [
      [1996, 5],
      [1996, 6, 1],
    ])
    assert.deepEqual(sgf.parseDates('1996-05,1997'), [[1996, 5], [1997]])
    assert.deepEqual(sgf.parseDates('1996-05-06,07,08'), [
      [1996, 5, 6],
      [1996, 5, 7],
      [1996, 5, 8],
    ])
    assert.deepEqual(sgf.parseDates('1996,1997'), [[1996], [1997]])
    assert.deepEqual(sgf.parseDates('1996-12-27,28,1997-01-03,04'), [
      [1996, 12, 27],
      [1996, 12, 28],
      [1997, 1, 3],
      [1997, 1, 4],
    ])
  })
})

describe('stringifyDates', () => {
  it('should work', () => {
    assert.equal(
      sgf.stringifyDates([
        [1996, 5],
        [1996, 6],
      ]),
      '1996-05,06',
    )
    assert.equal(
      sgf.stringifyDates([
        [1996, 5],
        [1996, 6, 1],
      ]),
      '1996-05,06-01',
    )
    assert.equal(sgf.stringifyDates([[1996, 5], [1997]]), '1996-05,1997')
    assert.equal(
      sgf.stringifyDates([
        [1996, 5, 6],
        [1996, 5, 7],
        [1996, 5, 8],
      ]),
      '1996-05-06,07,08',
    )
    assert.equal(sgf.stringifyDates([[1996], [1997]]), '1996,1997')
    assert.equal(
      sgf.stringifyDates([
        [1996, 12, 27],
        [1996, 12, 28],
        [1997, 1, 3],
        [1997, 1, 4],
      ]),
      '1996-12-27,28,1997-01-03,04',
    )
  })
  it('should be able to handle empty strings', () => {
    assert.equal(sgf.stringifyDates([]), '')
  })
  it('should be inverse to parseDates', () => {
    let candidates = [
      [1996],
      [1997],
      [1996, 5],
      [1996, 6],
      [1996, 5, 6],
      [1996, 5, 7],
      [1996, 6, 6],
      [1997, 5, 6],
    ]

    let lists = candidates.flatMap((x) =>
      candidates.flatMap((y) => candidates.map((z) => [x, y, z])),
    )

    assert.deepEqual(
      lists.map((dates) => sgf.parseDates(sgf.stringifyDates(dates))),
      lists,
    )

    assert.deepEqual(
      sgf.parseDates(
        sgf.stringifyDates([
          [1996, 5],
          [1996, 6],
        ]),
      ),
      [
        [1996, 5],
        [1996, 6],
      ],
    )
    assert.deepEqual(
      sgf.parseDates(
        sgf.stringifyDates([
          [1996, 5, 6],
          [1996, 5, 7],
          [1996, 5, 8],
        ]),
      ),
      [
        [1996, 5, 6],
        [1996, 5, 7],
        [1996, 5, 8],
      ],
    )
    assert.deepEqual(sgf.parseDates(sgf.stringifyDates([[1996], [1997]])), [
      [1996],
      [1997],
    ])
    assert.deepEqual(
      sgf.parseDates(
        sgf.stringifyDates([
          [1996, 12, 27],
          [1996, 12, 28],
          [1997, 1, 3],
          [1997, 1, 4],
        ]),
      ),
      [
        [1996, 12, 27],
        [1996, 12, 28],
        [1997, 1, 3],
        [1997, 1, 4],
      ],
    )

    assert.equal(sgf.stringifyDates(sgf.parseDates('1996-05,06')), '1996-05,06')
    assert.equal(
      sgf.stringifyDates(sgf.parseDates('1996-05-06,07,08')),
      '1996-05-06,07,08',
    )
    assert.equal(sgf.stringifyDates(sgf.parseDates('1996,1997')), '1996,1997')
    assert.equal(
      sgf.stringifyDates(sgf.parseDates('1996-12-27,28,1997-01-03,04')),
      '1996-12-27,28,1997-01-03,04',
    )
  })
})

describe('parseVertex', () => {
  it('should return [-1, -1] when passing string with length > 2', () => {
    assert.deepEqual(sgf.parseVertex(''), [-1, -1])
    assert.deepEqual(sgf.parseVertex('d'), [-1, -1])
    assert.deepEqual(sgf.parseVertex('blah'), [-1, -1])
  })
  it('should work', () => {
    assert.deepEqual(sgf.parseVertex('bb'), [1, 1])
    assert.deepEqual(sgf.parseVertex('jj'), [9, 9])
    assert.deepEqual(sgf.parseVertex('jf'), [9, 5])
    assert.deepEqual(sgf.parseVertex('fa'), [5, 0])
    assert.deepEqual(sgf.parseVertex('fA'), [5, 26])
    assert.deepEqual(sgf.parseVertex('AB'), [26, 27])
  })
  it('should be left inverse to stringifyVertex', () => {
    let tests = [
      [-1, -1],
      [10, 5],
      [9, 28],
      [30, 27],
      [0, 0],
    ]
    tests.forEach((test) =>
      assert.deepEqual(sgf.parseVertex(sgf.stringifyVertex(test)), test),
    )
  })
})

describe('stringifyVertex', () => {
  it('should return empty string when passing negative values', () => {
    assert.equal(sgf.stringifyVertex([-4, -5]), '')
    assert.equal(sgf.stringifyVertex([-4, 5]), '')
    assert.equal(sgf.stringifyVertex([4, -5]), '')
  })
  it('should return empty string when passing too big values', () => {
    assert.equal(sgf.stringifyVertex([100, 100]), '')
    assert.equal(sgf.stringifyVertex([100, 1]), '')
    assert.equal(sgf.stringifyVertex([1, 100]), '')
  })
  it('should work', () => {
    assert.equal(sgf.stringifyVertex([1, 1]), 'bb')
    assert.equal(sgf.stringifyVertex([9, 9]), 'jj')
    assert.equal(sgf.stringifyVertex([9, 5]), 'jf')
    assert.equal(sgf.stringifyVertex([5, 0]), 'fa')
    assert.equal(sgf.stringifyVertex([5, 26]), 'fA')
    assert.equal(sgf.stringifyVertex([26, 27]), 'AB')
  })
  it('should be left inverse to parseVertex', () => {
    let tests = ['', 'df', 'AB', 'fA', 'fa']
    tests.forEach((test) =>
      assert.equal(sgf.stringifyVertex(sgf.parseVertex(test)), test),
    )
  })
})

describe('parseCompressedVertices', () => {
  it('should handle points normally', () => {
    assert.deepEqual(sgf.parseCompressedVertices('ce'), [sgf.parseVertex('ce')])
    assert.deepEqual(sgf.parseCompressedVertices('aa'), [sgf.parseVertex('aa')])
    assert.deepEqual(sgf.parseCompressedVertices('Az'), [sgf.parseVertex('Az')])
  })
  it('should handle one point compressions', () => {
    assert.deepEqual(sgf.parseCompressedVertices('ce:ce'), [
      sgf.parseVertex('ce'),
    ])
    assert.deepEqual(sgf.parseCompressedVertices('aa:aa'), [
      sgf.parseVertex('aa'),
    ])
    assert.deepEqual(sgf.parseCompressedVertices('Az:Az'), [
      sgf.parseVertex('Az'),
    ])
  })
  it('should handle compressions', () => {
    assert.deepEqual(sgf.parseCompressedVertices('aa:bb'), [
      [0, 0],
      [0, 1],
      [1, 0],
      [1, 1],
    ])
    assert.deepEqual(sgf.parseCompressedVertices('bb:aa'), [
      [0, 0],
      [0, 1],
      [1, 0],
      [1, 1],
    ])
  })
})

describe('escapeString', () => {
  it('should escape backslashes', () => {
    assert.equal(sgf.escapeString('hello\\world'), 'hello\\\\world')
  })
  it('should escape right brackets', () => {
    assert.equal(sgf.escapeString('hello]world'), 'hello\\]world')
  })
  it('should not escape left brackets', () => {
    assert.equal(sgf.escapeString('hello[world'), 'hello[world')
  })
})

describe('unescapeString', () => {
  it('should ignore escaped linebreaks', () => {
    assert.equal(sgf.unescapeString('hello\\\nworld'), 'helloworld')
    assert.equal(sgf.unescapeString('hello\\\rworld'), 'helloworld')
    assert.equal(sgf.unescapeString('hello\\\n\rworld'), 'helloworld')
    assert.equal(sgf.unescapeString('hello\\\r\nworld'), 'helloworld')
  })
  it('should read every kind of linebreak as one linebreak', () => {
    // FF[4] allows LF, CR, CRLF and LFCR; a lone CR used to vanish.
    assert.equal(sgf.unescapeString('line1\rline2'), 'line1\nline2')
    assert.equal(sgf.unescapeString('a\nb\r\nc\n\rd\re'), 'a\nb\nc\nd\ne')
  })
  it('should unescape backslashes and right brackets', () => {
    assert.equal(sgf.unescapeString('hello wor\\]ld'), 'hello wor]ld')
    assert.equal(sgf.unescapeString('hello wor\\\\ld'), 'hello wor\\ld')
    assert.equal(sgf.unescapeString('he\\]llo wor\\\\ld'), 'he]llo wor\\ld')
  })
  it('should ignore other backslashes', () => {
    assert.equal(sgf.unescapeString('h\\e\\llo world'), 'hello world')
    assert.equal(sgf.unescapeString('hello\\ world'), 'hello world')
  })
  it('should be left inverse to escapeString', () => {
    let texts = ['He()llo Wor\\\\[Foo;Bar]ld\\', 'Hello\\! []World!']

    texts.forEach((text) => {
      assert.equal(sgf.unescapeString(sgf.escapeString(text)), text)
    })
  })
})
