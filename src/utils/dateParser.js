/**
 * Date Parsing and OCR Clean-up Engine
 * Tailored for Indian FMCG products and fast-paced delivery warehouses (Zepto).
 */

const MONTH_MAP = {
  'JAN': 0, 'FEB': 1, 'MAR': 2, 'APR': 3, 'MAY': 4, 'JUN': 5, 
  'JUL': 6, 'AUG': 7, 'SEP': 8, 'OCT': 9, 'NOV': 10, 'DEC': 11,
  'JANUARY': 0, 'FEBRUARY': 1, 'MARCH': 2, 'APRIL': 3, 'MAY': 4, 'JUNE': 5, 
  'JULY': 6, 'AUGUST': 7, 'SEPTEMBER': 8, 'OCTOBER': 9, 'NOVEMBER': 10, 'DECEMBER': 11
};

// Common OCR mistakes for month abbreviations
const MONTH_TYPOS = {
  '0CT': 'OCT', 'OET': 'OCT', '0ET': 'OCT',
  '5EP': 'SEP', 'SFP': 'SEP', 'S5P': 'SEP',
  'FE8': 'FEB', 'FE8RUARY': 'FEBRUARY',
  'JAlN': 'JAN', 'JAl': 'JAN',
  'M4R': 'MAR', 'IV1AR': 'MAR', 'M1AR': 'MAR',
  '4PR': 'APR', 'APRI1': 'APRIL',
  'M4Y': 'MAY',
  'JUlN': 'JUN', 'JU1N': 'JUN', 'JUIN': 'JUN',
  'JU1Y': 'JUL', 'JULY': 'JUL',
  '4UG': 'AUG', 'A1UG': 'AUG', 'A8G': 'AUG',
  'N0V': 'NOV', 'NQV': 'NOV',
  'DFC': 'DEC', 'DEE': 'DEC'
};

/**
 * Normalizes common OCR letter-to-digit typos inside potential numeric date tokens.
 * Example: "12/O8/2O25" -> "12/08/2025", "l5-l2-25" -> "15-12-25"
 * @param {string} text 
 * @returns {string}
 */
export function cleanOcrText(text) {
  if (!text) return '';
  
  // 1. Normalize spacing and convert to uppercase
  let cleaned = text.toUpperCase().replace(/\s+/g, ' ');

  // Insert spacing between adjacent letters and numbers ONLY if followed by a date separator (e.g. EXP12/08/26 -> EXP 12/08/26)
  cleaned = cleaned.replace(/([A-Z])([0-9]{1,2}[-/\.])/g, '$1 $2');


  // 2. Globally fix month name typos so they match standard regexes
  for (const [typo, correct] of Object.entries(MONTH_TYPOS)) {
    const regex = new RegExp(`\\b${typo}\\b`, 'g');
    cleaned = cleaned.replace(regex, correct);
  }


  // 3. Identify potential date tokens containing slashes, dashes, or dots
  // e.g. 12/O8/2O25, l5-l2-25, 05.2O26
  const dateTokenRegex = /\b[A-Z0-9|]{1,2}[-/\.][A-Z0-9|]{1,2}[-/\.][A-Z0-9|]{2,4}\b|\b[A-Z0-9|]{1,2}[-/\.][A-Z0-9|]{2,4}\b/g;

  cleaned = cleaned.replace(dateTokenRegex, (match) => {
    // Split into segments to protect month names
    const segments = match.split(/[-/\.]/);
    const cleanedSegments = segments.map(seg => {
      // Check if it's a valid month name
      if (MONTH_MAP[seg] !== undefined) return seg;

      // Otherwise, assume it should be numeric and clean it
      return seg
        .replace(/[OQo]/g, '0')
        .replace(/[Il|L]/g, '1') // Map L and lowercase l to 1
        .replace(/S/g, '5')
        .replace(/B/g, '8')
        .replace(/Z/g, '2');
    });

    // Reconstruct token with its original delimiter
    const delimiter = match.includes('/') ? '/' : match.includes('-') ? '-' : '.';
    return cleanedSegments.join(delimiter);
  });

  return cleaned;
}

/**
 * Parses a date string of various layouts and returns a JS Date object.
 * Supports: YYYY-MM-DD, DD/MM/YYYY, DD/MM/YY, MM/YYYY, MM/YY, DD MMM YYYY, MMM YYYY, etc.
 * @param {string} dateStr 
 * @returns {Date|null}
 */
export function parseDateFromString(dateStr) {
  if (!dateStr || dateStr.toUpperCase() === 'N/A') return null;

  const cleanStr = dateStr.trim().toUpperCase().replace(/[^A-Z0-9/\-\.]/g, ' ');
  const parts = cleanStr.split(/[\/\-\.\s]+/).filter(Boolean);

  if (parts.length === 0) return null;

  let day = null;
  let month = null;
  let year = null;

  // Helper to clean OCR typos inside numeric date segments
  const cleanNumericSegment = (seg) => {
    return seg
      .replace(/[OQo]/g, '0')
      .replace(/[Il|L]/g, '1')
      .replace(/S/g, '5')
      .replace(/B/g, '8')
      .replace(/Z/g, '2');
  };

  // Resolve parts
  // 1. Check for month name in parts
  let monthNameIndex = -1;
  let monthVal = -1;

  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    if (MONTH_MAP[part] !== undefined) {
      monthVal = MONTH_MAP[part];
      monthNameIndex = i;
      break;
    }
  }

  if (monthNameIndex !== -1) {
    month = monthVal;
    // We have a textual month. Format is likely DD MMM YYYY, MMM YYYY, or MMM DD YYYY
    if (parts.length === 3) {
      // e.g. 24 JUN 2026 or JUN 24 2026
      const otherParts = parts
        .filter((_, idx) => idx !== monthNameIndex)
        .map(cleanNumericSegment);
      const p1 = parseInt(otherParts[0], 10);
      const p2 = parseInt(otherParts[1], 10);

      if (p1 > 31) {
        year = p1;
        day = p2;
      } else if (p2 > 31) {
        year = p2;
        day = p1;
      } else {
        // Default: p1 is day, p2 is year
        day = p1;
        year = p2;
      }
    } else if (parts.length === 2) {
      // e.g. JUN 2026 or JUN 26
      const otherPart = cleanNumericSegment(parts.filter((_, idx) => idx !== monthNameIndex)[0]);
      year = parseInt(otherPart, 10);
      day = 1;
    }
  } else {
    // 2. Purely numeric parts
    const nums = parts.map(p => parseInt(cleanNumericSegment(p), 10)).filter(n => !isNaN(n));


    if (nums.length === 3) {
      // Format can be YYYY-MM-DD or DD/MM/YY
      if (nums[0] > 1000) {
        // YYYY MM DD
        year = nums[0];
        month = nums[1] - 1;
        day = nums[2];
      } else {
        // DD MM YY(YY)
        day = nums[0];
        month = nums[1] - 1;
        year = nums[2];
        
        // Handle US fallback if day > 31 (impossible)
        if (month > 11 && month <= 31 && day <= 12) {
          const temp = day;
          day = month + 1;
          month = temp - 1;
        }
      }
    } else if (nums.length === 2) {
      // Format can be MM/YY or MM/YYYY (we exclude random floats like 27.00)
      const first = nums[0];
      const second = nums[1];
      
      let valid = false;
      // Month must be in range 1-12
      if (first >= 1 && first <= 12) {
        month = first - 1;
        year = second;
        valid = true;
      } else if (second >= 1 && second <= 12) {
        month = second - 1;
        year = first;
        valid = true;
      }
      
      if (!valid) return null;
      day = 1;
    }
  }

  if (year === null || month === null || isNaN(year) || isNaN(month)) return null;

  // Standardize 2-digit years to 20XX
  if (year < 100) {
    year = 2000 + year;
  }

  // Final validation of bounds
  if (month < 0 || month > 11) return null;
  
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  if (day === null || isNaN(day)) {
    day = 1;
  } else {
    day = Math.max(1, Math.min(daysInMonth, day));
  }

  const dateObj = new Date(year, month, day);
  return isNaN(dateObj.getTime()) ? null : dateObj;
}

/**
 * Formats a Date object to standard YYYY-MM-DD.
 * @param {Date} date 
 * @returns {string}
 */
export function formatDateISO(date) {
  if (!date) return 'N/A';
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Formats a Date object to standard DD/MM/YYYY.
 * @param {Date} date 
 * @returns {string}
 */
export function formatDateDisplay(date) {
  if (!date) return 'N/A';
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${d}/${m}/${y}`;
}

/**
 * Searches the OCR text for shelf-life instructions and returns duration.
 * @param {string} text 
 * @returns {{value: number, unit: 'days'|'months'|'years'}|null}
 */
export function parseShelfLifeDuration(text) {
  const durationRegex = /(?:best\s*before|use\s*within|shelf\s*life|expiry\s*within|expired?\s*after)\s*:?\s*(\d+)\s*(month|months|mon|mons|day|days|year|years|yr|yrs|week|weeks|wk|wks)/i;
  const match = text.match(durationRegex);
  
  if (match) {
    const val = parseInt(match[1], 10);
    const unitStr = match[2].toLowerCase();
    
    let unit = 'months';
    if (unitStr.startsWith('day')) {
      unit = 'days';
    } else if (unitStr.startsWith('year') || unitStr.startsWith('yr')) {
      unit = 'years';
    } else if (unitStr.startsWith('week') || unitStr.startsWith('wk')) {
      unit = 'days';
      return { value: val * 7, unit }; // convert weeks to days
    }
    
    return { value: val, unit };
  }
  return null;
}

/**
 * Extracts MFG Date, Expiry Date, Batch No, MRP, and Shelf-life from OCR output.
 * @param {string} rawText 
 * @returns {object}
 */
export function extractDatesAndDetails(rawText) {
  const text = cleanOcrText(rawText);

  // 1. Regex to find dates in text
  // We restrict the 2-segment pattern to NOT use dot '.' to avoid matching decimal prices
  const datePatterns = [
    // DD/MM/YYYY or DD/MM/YY
    /\b\d{1,2}[-/\.]\d{1,2}[-/\.]\d{2,4}\b/g,
    // MM/YYYY or MM/YY (only slashes or dashes)
    /\b\d{1,2}[/-]\d{2,4}\b/g,
    // DD MMM YYYY or DD-MMM-YY
    /\b\d{1,2}[-/\.\s]+(?:JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)[A-Z]*[-/\.\s]+\d{2,4}\b/gi,
    // MMM YYYY or MMM-YY
    /\b(?:JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)[A-Z]*[-/\.\s]+\d{2,4}\b/gi,
    // DD MM YYYY or DD MM YY (space-separated)
    /\b\d{1,2}\s+\d{1,2}\s+\d{2,4}\b/g,
    // MM YYYY or MM YY (space-separated)
    /\b\d{1,2}\s+\d{2,4}\b/g
  ];


  // Collect all date matches
  let matches = [];
  for (const pattern of datePatterns) {
    let match;
    while ((match = pattern.exec(text)) !== null) {
      const parsed = parseDateFromString(match[0]);
      if (parsed) {
        matches.push({
          str: match[0],
          index: match.index,
          parsed
        });
      }
    }
  }

  // Filter out duplicates (overlapping indices)
  matches = matches.filter((m, idx, self) => 
    self.findIndex(other => 
      other.index <= m.index && 
      (other.index + other.str.length) >= (m.index + m.str.length)
    ) === idx
  );

  // Sort matches by appearance in text
  matches.sort((a, b) => a.index - b.index);

  // 2. Identify contexts
  let mfgDateObj = null;
  let expDateObj = null;
  let mfgDateStr = 'N/A';
  let expDateStr = 'N/A';

  const mfgKeywordsText = 'mfg|mfd|pkd|pkg|packed|manufacturing|packaged|packed\\s*on';
  const expKeywordsText = 'exp|expiry|expiry\\s*date|use\\s*by|use\\s*before|best\\s*before|expiry\\s*on|bb';

  // Label matches based on the closest preceding keyword (within 30 characters)
  const labeledDates = matches.map(m => {
    const startIdx = Math.max(0, m.index - 30);
    const context = text.substring(startIdx, m.index);
    
    let label = 'UNKNOWN';
    const mfgMatch = context.match(new RegExp(`.*(${mfgKeywordsText})`, 'i'));
    const expMatch = context.match(new RegExp(`.*(${expKeywordsText})`, 'i'));
    
    const mfgIdx = mfgMatch ? context.lastIndexOf(mfgMatch[1]) : -1;
    const expIdx = expMatch ? context.lastIndexOf(expMatch[1]) : -1;
    
    if (mfgIdx !== -1 || expIdx !== -1) {
      if (mfgIdx > expIdx) {
        label = 'MFG';
      } else {
        label = 'EXP';
      }
    }
    return { ...m, label };
  });

  // Assign MFG / EXP based on labels
  const mfgMatches = labeledDates.filter(d => d.label === 'MFG');
  const expMatches = labeledDates.filter(d => d.label === 'EXP');
  const unknownMatches = labeledDates.filter(d => d.label === 'UNKNOWN');

  if (mfgMatches.length > 0) {
    mfgDateObj = mfgMatches[0].parsed;
  }
  if (expMatches.length > 0) {
    expDateObj = expMatches[0].parsed;
  }

  // Resolve unknowns chronologically or by elimination
  if (!mfgDateObj && !expDateObj) {
    if (unknownMatches.length >= 2) {
      // Earlier date is MFG, later is EXP
      const sortedUnknowns = [...unknownMatches].sort((a, b) => a.parsed.getTime() - b.parsed.getTime());
      mfgDateObj = sortedUnknowns[0].parsed;
      expDateObj = sortedUnknowns[sortedUnknowns.length - 1].parsed;
    } else if (unknownMatches.length === 1) {
      // Default single date to EXP (warehouse is interested in expiry)
      expDateObj = unknownMatches[0].parsed;
    }
  } else if (mfgDateObj && !expDateObj && unknownMatches.length > 0) {
    // Find the latest unknown that is after MFG date
    const validExp = unknownMatches.filter(u => u.parsed.getTime() > mfgDateObj.getTime());
    if (validExp.length > 0) {
      expDateObj = validExp[validExp.length - 1].parsed;
    }
  } else if (!mfgDateObj && expDateObj && unknownMatches.length > 0) {
    // Find the earliest unknown that is before EXP date
    const validMfg = unknownMatches.filter(u => u.parsed.getTime() < expDateObj.getTime());
    if (validMfg.length > 0) {
      mfgDateObj = validMfg[0].parsed;
    }
  }

  // 3. Shelf-life duration processing
  const duration = parseShelfLifeDuration(text);
  let durationDescription = 'N/A';
  if (duration) {
    durationDescription = `${duration.value} ${duration.unit}`;
    if (mfgDateObj && !expDateObj) {
      expDateObj = new Date(mfgDateObj.getTime());
      if (duration.unit === 'days') {
        expDateObj.setDate(expDateObj.getDate() + duration.value);
      } else if (duration.unit === 'months') {
        expDateObj.setMonth(expDateObj.getMonth() + duration.value);
      } else if (duration.unit === 'years') {
        expDateObj.setFullYear(expDateObj.getFullYear() + duration.value);
      }
    }
  }

  // 4. Adjust Expiry Day if date format was month-only (MM/YY or MMM YY)
  if (expDateObj) {
    const isMonthOnlyFormat = matches.some(m => 
      m.parsed.getTime() === expDateObj.getTime() && 
      (/^\d{1,2}[/-]\d{2,4}$/.test(m.str.trim()) || /^[A-Z]+[-/\.\s]+\d{2,4}$/i.test(m.str.trim()))
    );

    if (isMonthOnlyFormat) {
      const y = expDateObj.getFullYear();
      const m = expDateObj.getMonth();
      expDateObj = new Date(y, m + 1, 0); // last day of that month
    }
  }

  mfgDateStr = mfgDateObj ? formatDateISO(mfgDateObj) : 'N/A';
  expDateStr = expDateObj ? formatDateISO(expDateObj) : 'N/A';

  // 5. Batch Number extraction (ordered from longest keyword to shortest, using robust separators)
  let batchNumber = 'N/A';
  const batchMatch = text.match(/(?:batch\s*no|batch\s*number|lot\s*no|lot\s*number|b\.?\s*no|l\.?\s*no|batch|lot|b\.?\s*code)[\s:.-]*([a-z0-9-]+)/i);
  if (batchMatch && batchMatch[1]) {
    batchNumber = batchMatch[1].trim().toUpperCase();
  }

  // 6. MRP / Price extraction (supports dot-separated initials M.R.P. and multi-char separators)
  let mrp = 'N/A';
  const mrpMatch = text.match(/(?:m\.?r\.?p\.?|price|rs|val|amount)[\s:.-]*(?:rs\.?|val|mrp)?[\s:.-]*([a-z0-9.,\/-]+)/i);
  if (mrpMatch && mrpMatch[1]) {


    let priceNum = mrpMatch[1].toUpperCase()
      .replace(/[OQo]/g, '0')
      .replace(/[Il|]/g, '1')
      .replace(/[^0-9.]/g, ''); // strip slash, hyphen, or other noise
    
    // Remove trailing dot if any
    if (priceNum.endsWith('.')) {
      priceNum = priceNum.slice(0, -1);
    }
    mrp = `₹${priceNum}`;
  }

  // 7. Guess Product Name if possible (fallback)
  let productName = 'Unknown Product';
  const lines = rawText.split('\n').map(l => l.trim()).filter(Boolean);
  for (let line of lines) {
    if (
      line.length > 3 &&
      !line.match(/(mfg|mfd|exp|batch|lot|b\.?no|m\.?r\.?p|rs|price|date|pkg|net|qty|packed|before|use)/i) &&
      !line.match(/\d{2}[-/.]\d{2}[-/.]\d{2,4}/)
    ) {
      productName = line;
      break;
    }
  }

  return {
    productName,
    batchNumber,
    mfgDate: mfgDateStr,
    expDate: expDateStr,
    mrp,
    shelfLife: durationDescription
  };
}
