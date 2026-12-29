/**
 * Estimate data: URL byte lengths *without* allocating large buffers.
 * - Fetch percent-decodes a base64 body before decoding it.
 * - Node's Buffer.from(body, 'base64') sizes its backing allocation from the
 *   percent-decoded body, including ignored characters and content after padding.
 * - Non-base64 data is percent-decoded and then encoded as UTF-8.
 */
/**
 * @param {int} charCode
 * @returns {boolean}
 * @ensures result === ((48 <= charCode && charCode <= 57) || (65 <= charCode && charCode <= 70) || (97 <= charCode && charCode <= 102))
 */
const isHexDigit = (charCode) =>
  (charCode >= 48 && charCode <= 57) ||
  (charCode >= 65 && charCode <= 70) ||
  (charCode >= 97 && charCode <= 102);

/**
 * @param {string} str
 * @param {int} i
 * @param {int} len
 * @returns {boolean}
 * @requires 0 <= i && i <= len && len === str.length && len <= 536870911
 * @ensures implies(result, i + 2 < len)
 * @ensures implies(result, (48 <= str.charCodeAt(i + 1) && str.charCodeAt(i + 1) <= 57) || (65 <= str.charCodeAt(i + 1) && str.charCodeAt(i + 1) <= 70) || (97 <= str.charCodeAt(i + 1) && str.charCodeAt(i + 1) <= 102))
 * @ensures implies(result, (48 <= str.charCodeAt(i + 2) && str.charCodeAt(i + 2) <= 57) || (65 <= str.charCodeAt(i + 2) && str.charCodeAt(i + 2) <= 70) || (97 <= str.charCodeAt(i + 2) && str.charCodeAt(i + 2) <= 102))
 */
const isPercentEncodedByte = (str, i, len) =>
  i + 2 < len && isHexDigit(str.charCodeAt(i + 1)) && isHexDigit(str.charCodeAt(i + 2));

/**
 * @param {int} charCode
 * @returns {int}
 * @requires (48 <= charCode && charCode <= 57) || (65 <= charCode && charCode <= 70) || (97 <= charCode && charCode <= 102)
 * @ensures 0 <= result && result <= 15
 * @ensures implies(charCode <= 57, result === charCode - 48)
 * @ensures implies(charCode >= 65 && charCode <= 70, result === charCode - 55)
 * @ensures implies(charCode >= 97, result === charCode - 87)
 */
const hexValue = (charCode) => (charCode <= 57 ? charCode - 48 : (charCode & 0xdf) - 55);

/**
 * @param {int} charCode
 * @returns {boolean}
 * @ensures result === ((65 <= charCode && charCode <= 90) || (97 <= charCode && charCode <= 122) || (48 <= charCode && charCode <= 57) || charCode === 43 || charCode === 45 || charCode === 47 || charCode === 95)
 */
const isBase64Char = (charCode) =>
  (charCode >= 65 && charCode <= 90) || // A-Z
  (charCode >= 97 && charCode <= 122) || // a-z
  (charCode >= 48 && charCode <= 57) || // 0-9
  charCode === 43 || // +
  charCode === 47 || // /
  charCode === 45 || // - (base64url)
  charCode === 95; // _ (base64url)

/**
 * @param {int} charCode
 * @returns {boolean}
 * @ensures result === (charCode === 32 || charCode === 9 || charCode === 10 || charCode === 12 || charCode === 13)
 */
const isBase64Whitespace = (charCode) =>
  charCode === 9 || charCode === 10 || charCode === 12 || charCode === 13 || charCode === 32;

/**
 * @param {int} significant
 * @returns {int}
 * @requires 0 <= significant && significant <= 536870911
 * @ensures 0 <= result && result <= significant
 * @ensures implies(significant % 4 === 0, 4 * result === 3 * significant)
 */
const base64Bytes = (significant) => {
  const groups = Math.floor(significant / 4);
  const remainder = significant % 4;
  return groups * 3 + (remainder === 2 ? 1 : remainder === 3 ? 2 : 0);
};

// Buffer.byteLength(body, 'base64') uses the raw string length as an allocation
// upper bound even when Buffer.from later ignores characters or stops at '='.
/**
 * @param {string} body
 * @returns {int}
 * @requires body.length <= 536870911
 * @ensures 0 <= result && 4 * result <= 3 * body.length
 * @ensures implies(body.length === 0, result === 0)
 */
const estimateBase64BufferAllocation = (body) => {
  const len = body.length;
  let padding = 0;

  if (len > 0 && body.charCodeAt(len - 1) === 61 /* '=' */) {
    padding++;

    if (len > 1 && body.charCodeAt(len - 2) === 61 /* '=' */) {
      padding++;
    }
  }

  return Math.floor(((len - padding) * 3) / 4);
};

/**
 * @param {string} body
 * @returns {int}
 * @requires body.length <= 536870911
 * @ensures 0 <= result && result <= body.length
 * @numeric int
 */
const estimatePercentDecodedBase64BufferAllocation = (body) => {
  // Ordinary Base64 needs only its length and trailing padding.
  if (body.indexOf('%') === -1) {
    return estimateBase64BufferAllocation(body);
  }

  let length = 0;
  let previous = 0;
  let last = 0;

  /**
   * @invariant 0 <= i && i <= len && len === body.length && 0 <= length && length <= i && (length === 0 ? last === 0 : true) && (length <= 1 ? previous === 0 : true)
   * @decreases len - i
   */
  for (let i = 0, len = body.length; i < len; i++) {
    let code = body.charCodeAt(i);
    if (code === 37 /* '%' */ && isPercentEncodedByte(body, i, len)) {
      code = hexValue(body.charCodeAt(i + 1)) * 16 + hexValue(body.charCodeAt(i + 2));
      i += 2;
    }
    length++;
    previous = last;
    last = code;
  }

  const padding = last === 61 ? (previous === 61 ? 2 : 1) : 0;
  return Math.floor(((length - padding) * 3) / 4);
};

/**
 * @param {string} body
 * @returns {int}
 * @requires body.length <= 536870911
 * @ensures 0 <= result && result <= body.length
 * @numeric int
 */
const estimatePercentDecodedBase64Bytes = (body) => {
  const len = body.length;
  let significant = 0;
  let padding = 0;
  let invalid = false;

  /**
   * @invariant 0 <= i && i <= len && 0 <= significant && 0 <= padding && significant + padding <= i
   * @decreases len - i
   */
  for (let i = 0; i < len; i++) {
    let code = body.charCodeAt(i);

    if (code === 37 /* '%' */ && isPercentEncodedByte(body, i, len)) {
      code = hexValue(body.charCodeAt(i + 1)) * 16 + hexValue(body.charCodeAt(i + 2));
      i += 2;
    }

    if (isBase64Whitespace(code)) {
      continue;
    }

    if (code === 61 /* '=' */) {
      padding++;
      continue;
    }

    if (!isBase64Char(code) || padding > 0) {
      invalid = true;
      continue;
    }

    significant++;
  }

  // Fetch rejects malformed forgiving-base64 input. Returning the raw-size
  // allocation bound keeps that invalid input from becoming a pre-check bypass.
  if (
    invalid ||
    padding > 2 ||
    (padding > 0 && (significant + padding) % 4 !== 0) ||
    significant % 4 === 1
  ) {
    return estimateBase64BufferAllocation(body);
  }

  return base64Bytes(significant);
};

const estimateDataURLBytes = (url, estimateBase64, base64Pattern) => {
  if (!url || typeof url !== 'string') return 0;
  if (!/^data:/i.test(url)) return 0;

  const comma = url.indexOf(',');
  if (comma < 0) return 0;

  const meta = url.slice(5, comma);
  const body = url.slice(comma + 1);
  const isBase64 = base64Pattern.test(meta);

  if (isBase64) {
    return estimateBase64(body);
  }

  // Compute UTF-8 byte length directly from UTF-16 code units without allocating
  // a byte buffer (TextEncoder.encode would defeat the DoS guard on large bodies).
  // Valid %XX triplets count as one decoded byte; this matches the bytes that
  // decodeURIComponent(body) would produce before Buffer re-encodes the string.
  let bytes = 0;
  for (let i = 0, len = body.length; i < len; i++) {
    const c = body.charCodeAt(i);
    if (c === 37 /* '%' */ && isPercentEncodedByte(body, i, len)) {
      bytes += 1;
      i += 2;
    } else if (c < 0x80) {
      bytes += 1;
    } else if (c < 0x800) {
      bytes += 2;
    } else if (c >= 0xd800 && c <= 0xdbff && i + 1 < len) {
      const next = body.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        bytes += 4;
        i++;
      } else {
        bytes += 3;
      }
    } else {
      bytes += 3;
    }
  }
  return bytes;
};

/**
 * Estimate the percent-decoded payload size used by Fetch data: URLs.
 *
 * @param {string} url
 * @returns {number}
 */
export default function estimateDataURLDecodedBytes(url) {
  // Fetch removes URL fragments before processing a data: URL.
  const fragmentIndex = typeof url === 'string' ? url.indexOf('#') : -1;

  // Intervening tab/LF/CR are removed by URL preprocessing, and form feeds are
  // percent-encoded in the serialized path, so they cannot form a marker suffix.
  return estimateDataURLBytes(
    fragmentIndex === -1 ? url : url.slice(0, fragmentIndex),
    estimatePercentDecodedBase64Bytes,
    /; *base64[\t\n\r ]*$/i
  );
}

/**
 * Estimate the Buffer backing allocation used after Node's percent-decoding step.
 *
 * @param {string} url
 * @returns {number}
 */
export function estimateDataURLBufferAllocation(url) {
  // Match fromDataURI's case-insensitive protocol and encoding suffix.
  return estimateDataURLBytes(url, estimatePercentDecodedBase64BufferAllocation, /;base64$/i);
}
