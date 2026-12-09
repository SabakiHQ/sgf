const alpha = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'

exports.escapeString = function (input) {
  return input.toString().replace(/\\/g, '\\\\').replace(/\]/g, '\\]')
}

exports.unescapeString = function (input) {
  let result = []
  let inBackslash = false

  input = input.replace(/\r\n|\n\r|\r/g, '\n')

  for (let i = 0; i < input.length; i++) {
    if (!inBackslash) {
      if (input[i] !== '\\') result.push(input[i])
      else if (input[i] === '\\') inBackslash = true
    } else {
      if (input[i] !== '\n') result.push(input[i])

      inBackslash = false
    }
  }

  return result.join('')
}

exports.parseDates = function (input) {
  input = input.trim()

  if (
    !input.match(
      /^(\d{4}(-\d{1,2}(-\d{1,2})?)?(\s*,\s*(\d{4}|(\d{4}-)?\d{1,2}(-\d{1,2})?))*)?$/,
    )
  )
    return null

  if (input.trim() === '') return []

  let dates = input.split(',').map((x) => x.trim().split('-'))

  for (let i = 1; i < dates.length; i++) {
    let date = dates[i]
    let prev = dates[i - 1]

    if (date[0].length !== 4) {
      // No year

      if (date.length === 1 && prev.length === 3) {
        // Add month
        date.unshift(prev[1])
      }

      // Add year
      date.unshift(prev[0])
    }
  }

  return dates.map((x) => x.map((y) => +y))
}

exports.stringifyDates = function (dates) {
  if (dates.length === 0) return ''

  let datesCopy = [dates[0].slice()]

  for (let i = 1; i < dates.length; i++) {
    let date = dates[i]
    let prev = dates[i - 1]
    let k = 0

    // Leave out the parts that `parseDates` takes over from the previous date.
    // A single number is a day after a full date and a month otherwise.

    if (date[0] === prev[0]) {
      if (date.length === 2 && prev.length !== 3) k = 1
      else if (date.length === 3)
        k = prev.length === 3 && date[1] === prev[1] ? 2 : 1
    }

    datesCopy.push(date.slice(k))
  }

  return datesCopy
    .map((x) => x.map((y) => (y > 9 ? '' + y : '0' + y)).join('-'))
    .join(',')
}

exports.parseVertex = function (input) {
  if (input.length !== 2) return [-1, -1]
  return input.split('').map((x) => alpha.indexOf(x))
}

exports.stringifyVertex = function ([x, y]) {
  if (Math.min(x, y) < 0 || Math.max(x, y) >= alpha.length) return ''
  return alpha[x] + alpha[y]
}

exports.parseCompressedVertices = function (input) {
  let colon = input.indexOf(':')
  if (colon < 0) return [exports.parseVertex(input)]

  let [x1, y1] = exports.parseVertex(input.slice(0, colon))
  let [x2, y2] = exports.parseVertex(input.slice(colon + 1))
  let vertices = []

  for (let i = Math.min(x1, x2); i <= Math.max(x1, x2); i++) {
    for (let j = Math.min(y1, y2); j <= Math.max(y1, y2); j++) {
      vertices.push([i, j])
    }
  }

  return vertices
}
