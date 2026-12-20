/**
 * Беларускі модуль пераўтварэння лічбаў і лічэбнікаў у тэкставы запіс словамі
 * для паўнавартаснага і дакладнага агучвання ў сінтэзатары маўлення (TTS).
 */

const ONES: Record<number, string> = {
  0: "нуль",
  1: "адзін",
  2: "два",
  3: "тры",
  4: "чатыры",
  5: "пяць",
  6: "шэсць",
  7: "сем",
  8: "восем",
  9: "дзевяць",
  10: "дзесяць",
  11: "адзінаццаць",
  12: "дванаццаць",
  13: "трынаццаць",
  14: "чатырнаццаць",
  15: "пятнаццаць",
  16: "шаснаццаць",
  17: "сямнаццаць",
  18: "васямнаццаць",
  19: "дзевятнаццаць",
};

const TENS: Record<number, string> = {
  2: "дваццаць",
  3: "трыццаць",
  4: "сорак",
  5: "пяцьдзясят",
  6: "шэсцьдзясят",
  7: "семдзесят",
  8: "восемдзесят",
  9: "дзевяноста",
};

const HUNDREDS: Record<number, string> = {
  1: "сто",
  2: "дзвесце",
  3: "трыста",
  4: "чатырыста",
  5: "пяцьсот",
  6: "шэсцьсот",
  7: "семсот",
  8: "восемсот",
  9: "дзевяцьсот",
};

// Парадкавыя лічэбнікі (назоўны склон мужчынскі род)
const ORDINAL_ONES: Record<number, string> = {
  1: "першы",
  2: "другі",
  3: "трэці",
  4: "чацвёрты",
  5: "пяты",
  6: "шосты",
  7: "сёмы",
  8: "восьмы",
  9: "дзявяты",
  10: "дзясяты",
  11: "адзінаццаты",
  12: "дванаццаты",
  13: "трынаццаты",
  14: "чатырнаццаты",
  15: "пятнаццаты",
  16: "шаснаццаты",
  17: "сямнаццаты",
  18: "васямнаццаты",
  19: "дзевятнаццаты",
};

const ORDINAL_TENS: Record<number, string> = {
  2: "дваццаты",
  3: "трыццаты",
  4: "саракавы",
  5: "пяцідзясяты",
  6: "шасцідзясяты",
  7: "сямідзясяты",
  8: "васьмідзясяты",
  9: "дзевяносты",
};

const ORDINAL_HUNDREDS: Record<number, string> = {
  1: "соты",
  2: "двухсоты",
  3: "трохсоты",
  4: "чатырохсоты",
  5: "пяцісоты",
  6: "шасцісоты",
  7: "сямісоты",
  8: "васьмісоты",
  9: "дзевяцісоты",
};

const ORDINAL_THOUSANDS: Record<number, string> = {
  1: "тысячны",
  2: "двухтысячны",
  3: "трохтысячны",
  4: "чатырохтысячны",
  5: "пяцітысячны",
  6: "шасцітысячны",
  7: "сямітысячны",
  8: "васьмітысячны",
  9: "дзевяцітысячны",
};

// Скланенне для месяцаў (родны склон: 1 студзеня, 3 ліпеня...)
const MONTHS_GENITIVE = [
  "студзеня", "лютага", "сакавіка", "красавіка", "траўня", "чэрвеня",
  "ліпеня", "жніўня", "верасня", "кастрычніка", "лістапада", "снежня",
  "мая"
];

function getScaleName(scaleIndex: number, count: number): string {
  const lastTwo = count % 100;
  const lastOne = count % 10;
  if (scaleIndex === 1) {
    if (lastTwo >= 11 && lastTwo <= 19) return "тысяч";
    if (lastOne === 1) return "тысяча";
    if (lastOne >= 2 && lastOne <= 4) return "тысячы";
    return "тысяч";
  } else if (scaleIndex === 2) {
    if (lastTwo >= 11 && lastTwo <= 19) return "мільёнаў";
    if (lastOne === 1) return "мільён";
    if (lastOne >= 2 && lastOne <= 4) return "мільёны";
    return "мільёнаў";
  } else if (scaleIndex === 3) {
    if (lastTwo >= 11 && lastTwo <= 19) return "мільярдаў";
    if (lastOne === 1) return "мільярд";
    if (lastOne >= 2 && lastOne <= 4) return "мільярды";
    return "мільярдаў";
  }
  return "";
}

function triadToWords(num: number, isFem: boolean = false): string[] {
  const words: string[] = [];
  const h = Math.floor(num / 100);
  const rem = num % 100;

  if (h > 0 && HUNDREDS[h]) {
    words.push(HUNDREDS[h]);
  }

  if (rem >= 1 && rem <= 19) {
    if (rem === 1 && isFem) {
      words.push("адна");
    } else if (rem === 2 && isFem) {
      words.push("дзве");
    } else {
      words.push(ONES[rem]);
    }
  } else if (rem >= 20) {
    const t = Math.floor(rem / 10);
    const o = rem % 10;
    if (TENS[t]) words.push(TENS[t]);
    if (o > 0) {
      if (o === 1 && isFem) {
        words.push("адна");
      } else if (o === 2 && isFem) {
        words.push("дзве");
      } else if (ONES[o]) {
        words.push(ONES[o]);
      }
    }
  }
  return words;
}

/**
 * Ператварае цэлы дадатны лік у колькасны лічэбнік (напр. 2024 -> дзве тысячы дваццаць чатыры)
 */
export function integerToCardinalBelarusian(num: number): string {
  if (num === 0) return "нуль";
  if (num < 0) return "мінус " + integerToCardinalBelarusian(-num);

  const triads: number[] = [];
  let temp = num;
  while (temp > 0) {
    triads.push(temp % 1000);
    temp = Math.floor(temp / 1000);
  }

  const parts: string[] = [];
  for (let i = triads.length - 1; i >= 0; i--) {
    const val = triads[i];
    if (val === 0) continue;
    const isFem = i === 1; // для тысяч ("адна тысяча", "дзве тысячы")
    const triadWords = triadToWords(val, isFem);
    parts.push(...triadWords);
    const scale = getScaleName(i, val);
    if (scale) parts.push(scale);
  }

  return parts.join(" ");
}

export type BelarusianOrdinalCase =
  | "nom"
  | "gen"
  | "dat"
  | "acc"
  | "ins"
  | "loc"
  | "fem_nom"
  | "fem_gen"
  | "fem_dat"
  | "fem_acc"
  | "fem_ins"
  | "fem_loc"
  | "neut_nom"
  | "plural_nom"
  | "plural_gen"
  | "plural_ins";

/**
 * Ператварае лік у парадкавы лічэбнік у патрэбным склоне/родзе/ліку
 * (напрыклад: 22 -> другі, другога, другому, другіх, другім, другія, другая, другое...)
 */
export function integerToOrdinalBelarusian(num: number, grammaticalCase: BelarusianOrdinalCase = "nom"): string {
  if (num < 0 || num > 9999) {
    return integerToCardinalBelarusian(num);
  }

  let prefixParts: string[] = [];
  let ordinalBase = "";

  if (num === 0) {
    ordinalBase = "нулявы";
  } else {
    const thousands = Math.floor(num / 1000);
    const rem1000 = num % 1000;
    const hundreds = Math.floor(rem1000 / 100);
    const rem100 = rem1000 % 100;

    let lastVal = 0;

    if (thousands > 0) {
      if (rem1000 === 0) {
        lastVal = thousands * 1000;
      } else {
        if (thousands === 1) {
          prefixParts.push("тысяча");
        } else if (thousands === 2) {
          prefixParts.push("дзве тысячы");
        } else {
          prefixParts.push(...triadToWords(thousands, true), getScaleName(1, thousands));
        }
      }
    }

    if (lastVal === 0 && hundreds > 0) {
      if (rem100 === 0) {
        lastVal = hundreds * 100;
      } else {
        prefixParts.push(HUNDREDS[hundreds]);
      }
    }

    if (lastVal === 0 && rem100 > 0) {
      if (rem100 < 20 || rem100 % 10 === 0) {
        lastVal = rem100;
      } else {
        const t = Math.floor(rem100 / 10);
        prefixParts.push(TENS[t]);
        lastVal = rem100 % 10;
      }
    }

    if (lastVal === 0 && num > 0) {
      lastVal = num;
    }

    if (lastVal >= 1 && lastVal <= 19) {
      ordinalBase = ORDINAL_ONES[lastVal] || "";
    } else if (lastVal >= 20 && lastVal <= 90 && lastVal % 10 === 0) {
      ordinalBase = ORDINAL_TENS[lastVal / 10] || "";
    } else if (lastVal >= 100 && lastVal <= 900 && lastVal % 100 === 0) {
      ordinalBase = ORDINAL_HUNDREDS[lastVal / 100] || "";
    } else if (lastVal >= 1000 && lastVal <= 9000 && lastVal % 1000 === 0) {
      ordinalBase = ORDINAL_THOUSANDS[lastVal / 1000] || "";
    }
  }

  if (!ordinalBase) {
    return integerToCardinalBelarusian(num);
  }

  let finalOrdinal = ordinalBase;
  const stem = ordinalBase.replace(/(ы|і|ой)$/, "");
  const isTreci = ordinalBase === "трэці";
  const isDruhi = ordinalBase === "другі";
  const isStressedO = isDruhi || ordinalBase === "саракавы" || ordinalBase === "нулявы";

  switch (grammaticalCase) {
    case "gen": // першага, другога, трэцяга, дваццаць чацвёртага, саракавога
      finalOrdinal = isTreci ? "трэцяга" : (isStressedO ? stem + "ога" : stem + "ага");
      break;
    case "dat": // першаму, другому, трэцяму, саракавому
      finalOrdinal = isTreci ? "трэцяму" : (isStressedO ? stem + "ому" : stem + "аму");
      break;
    case "acc":
      finalOrdinal = ordinalBase;
      break;
    case "ins":
    case "loc": // у першым, у другім, у трэцім, у дваццаць чацвёртым годзе
      finalOrdinal = (isTreci || isDruhi) ? stem + "ім" : stem + "ым";
      break;
    case "fem_nom": // першая, другая, трэцяя
      finalOrdinal = isTreci ? "трэцяя" : stem + "ая";
      break;
    case "fem_gen":
    case "fem_dat":
    case "fem_loc": // першай, другой, трэцяй, саракавой
      finalOrdinal = isTreci ? "трэцяй" : (isStressedO ? stem + "ой" : stem + "ай");
      break;
    case "fem_ins": // першаю, другою, трэцяю, саракавою
      finalOrdinal = isTreci ? "трэцяю" : (isStressedO ? stem + "ою" : stem + "аю");
      break;
    case "fem_acc": // першую, другую, трэцюю
      finalOrdinal = isTreci ? "трэцюю" : stem + "ую";
      break;
    case "neut_nom": // першае, другое, трэцяе, саракавое
      finalOrdinal = isTreci ? "трэцяе" : (isStressedO ? stem + "ое" : stem + "ае");
      break;
    case "plural_nom": // першыя, другія, трэція, дзевяностыя
      finalOrdinal = (isTreci || isDruhi) ? stem + "ія" : stem + "ыя";
      break;
    case "plural_gen": // першых, другіх, трэціх, дзевяностых, васьмідзесятых
      finalOrdinal = (isTreci || isDruhi) ? stem + "іх" : stem + "ых";
      break;
    case "plural_ins": // першымі, другімі, трэцімі, дзевяностымі
      finalOrdinal = (isTreci || isDruhi) ? stem + "імі" : stem + "ымі";
      break;
    case "nom":
    default:
      finalOrdinal = ordinalBase;
      break;
  }

  return [...prefixParts, finalOrdinal].join(" ");
}

/**
 * Асноўны нармалізатар тэксту для сінтэзу і арфаэпічнай транскрыпцыі:
 * знаходзіць усе лічбы ў тэксце і замяняе іх на адпаведныя беларускія словы
 * ў правільнай граматычнай форме.
 */
export function normalizeBelarusianNumbersInText(text: string): string {
  if (!text || typeof text !== "string") return "";

  let res = text;

  // 1. Дзесяцігоддзі і множныя лікі: 80-я, 90-я, 22-ія, 80-х, 90-х, 22-іх, 1990-я, 1990-х, 22-імі
  res = res.replace(/(?<![\p{L}\p{N}])(\d{1,4})[-\u2011](я|ія|ыя)(?![\p{L}\p{N}])/giu, (_match, nStr) => {
    const num = parseInt(nStr, 10);
    return integerToOrdinalBelarusian(num, "plural_nom");
  });
  res = res.replace(/(?<![\p{L}\p{N}])(\d{1,4})[-\u2011](х|іх|ых)(?![\p{L}\p{N}])/giu, (_match, nStr) => {
    const num = parseInt(nStr, 10);
    return integerToOrdinalBelarusian(num, "plural_gen");
  });
  res = res.replace(/(?<![\p{L}\p{N}])(\d{1,4})[-\u2011](мі|імі|ымі)(?![\p{L}\p{N}])/giu, (_match, nStr) => {
    const num = parseInt(nStr, 10);
    return integerToOrdinalBelarusian(num, "plural_ins");
  });

  // 2. Лічбы з дэфіснымі канчаткамі (жаночы, ніякі і мужчынскі род)
  res = res.replace(/(?<![\p{L}\p{N}])(\d{1,4})[-\u2011](ая|яя)(?![\p{L}\p{N}])/giu, (_match, nStr) => {
    const num = parseInt(nStr, 10);
    return integerToOrdinalBelarusian(num, "fem_nom");
  });
  res = res.replace(/(?<![\p{L}\p{N}])(\d{1,4})[-\u2011](е|ае|яе|ое)(?![\p{L}\p{N}])/giu, (_match, nStr) => {
    const num = parseInt(nStr, 10);
    return integerToOrdinalBelarusian(num, "neut_nom");
  });
  res = res.replace(/(?<![\p{L}\p{N}])(\d{1,4})[-\u2011](ую|юю)(?![\p{L}\p{N}])/giu, (_match, nStr) => {
    const num = parseInt(nStr, 10);
    return integerToOrdinalBelarusian(num, "fem_acc");
  });
  res = res.replace(/(?<![\p{L}\p{N}])(\d{1,4})[-\u2011](аю|яю|ою)(?![\p{L}\p{N}])/giu, (_match, nStr) => {
    const num = parseInt(nStr, 10);
    return integerToOrdinalBelarusian(num, "fem_ins");
  });
  res = res.replace(/(?<![\p{L}\p{N}])(\d{1,4})[-\u2011](й|ай|яй|ой)(?![\p{L}\p{N}])/giu, (_match, nStr) => {
    const num = parseInt(nStr, 10);
    return integerToOrdinalBelarusian(num, "fem_gen");
  });
  res = res.replace(/(?<![\p{L}\p{N}])(\d{1,4})[-\u2011](ы|і|ты|ці|гі|шы)(?![\p{L}\p{N}])/giu, (_match, nStr) => {
    const num = parseInt(nStr, 10);
    return integerToOrdinalBelarusian(num, "nom");
  });
  res = res.replace(/(?<![\p{L}\p{N}])(\d{1,4})[-\u2011](га|ага|яга|ога)(?![\p{L}\p{N}])/giu, (_match, nStr) => {
    const num = parseInt(nStr, 10);
    return integerToOrdinalBelarusian(num, "gen");
  });
  res = res.replace(/(?<![\p{L}\p{N}])(\d{1,4})[-\u2011](му|аму|яму|ому)(?![\p{L}\p{N}])/giu, (_match, nStr) => {
    const num = parseInt(nStr, 10);
    return integerToOrdinalBelarusian(num, "dat");
  });
  res = res.replace(/(?<![\p{L}\p{N}])(\d{1,4})[-\u2011](м|ым|ім)(?![\p{L}\p{N}])/giu, (_match, nStr) => {
    const num = parseInt(nStr, 10);
    return integerToOrdinalBelarusian(num, "loc");
  });

  // 3. Календарныя даты: "1 верасня", "22 верасня", "05 ліпеня", "25 сакавіка" -> "першага верасня", "дваццаць другога верасня"
  const monthsSet = new Set(MONTHS_GENITIVE);
  res = res.replace(
    /(?<![\p{L}\p{N}])(0?[1-9]|[12][0-9]|3[01])(\s+)([\p{L}\u0300\u0301\u00B4]+)(?![\p{L}\p{N}])/gu,
    (match, dayStr, space, nextWord) => {
      const cleanMonth = nextWord.replace(/[\u0300\u0301\u00B4]/g, "").toLowerCase();
      if (!monthsSet.has(cleanMonth)) return match;
      const day = parseInt(dayStr, 10);
      const dayWord = integerToOrdinalBelarusian(day, "gen");
      return `${dayWord}${space}${nextWord}`;
    }
  );

  // 4. Гады ў спалучэннях:
  // а) З прыназоўнікамі "у / ў / пры / пасля / каля / з / да" + годзе/году/года/г./гадах/гг.:
  res = res.replace(
    /(?<![\p{L}\p{N}])([уўУЎ]|пры|пасля|каля|з|да)(\s+)(\d{1,4})(\s*)([\p{L}\u0300\u0301\u00B4]+)(\.?)(?![\p{L}\p{N}])/giu,
    (match, prep, sp1, yearStr, sp2, yearWord, dot) => {
      const baseWord = yearWord.replace(/[\u0300\u0301\u00B4]/g, "").toLowerCase();
      const abbr = baseWord + dot;
      const isAbbrYear = abbr === "г.";
      const isAbbrYears = abbr === "гг.";
      if (!isAbbrYear && !isAbbrYears && !/^(годзе|году|года|гадах)$/.test(baseWord)) {
        return match;
      }
      const year = parseInt(yearStr, 10);
      const isPlural = isAbbrYears || baseWord === "гадах";
      const isGenitive = /^(да|пасля|каля|з)$/i.test(prep);
      const ord = isPlural
        ? integerToOrdinalBelarusian(year, "plural_gen")
        : (isGenitive ? integerToOrdinalBelarusian(year, "gen") : integerToOrdinalBelarusian(year, "loc"));
      const fullYearWord = isAbbrYear
        ? (isGenitive ? "года" : "годзе")
        : (isAbbrYears ? "гадах" : `${yearWord}${dot}`);
      const sep = sp2 || " ";
      return `${prep}${sp1}${ord}${sep}${fullYearWord}`;
    }
  );

  // б) "у 2024" (без слова "годзе", але пасля "у/ў")
  res = res.replace(/(?<![\p{L}\p{N}])([уўУЎ])\s+(\d{4})(?![\p{L}\p{N}])/giu, (match, prep, yearStr) => {
    const year = parseInt(yearStr, 10);
    if (year >= 1000 && year <= 2099) {
      const ord = integerToOrdinalBelarusian(year, "loc");
      return `${prep} ${ord} годзе`;
    }
    return match;
  });

  // в) "133 году" / "2024 году" (давальны склон: "сто трыццаць трэцяму году")
  res = res.replace(
    /(?<![\p{L}\p{N}])(\d{1,4})(\s+)([\p{L}\u0300\u0301\u00B4]+)(?![\p{L}\p{N}])/gu,
    (match, yearStr, sp, yearWord) => {
      const cleanYearWord = yearWord.replace(/[\u0300\u0301\u00B4]/g, "").toLowerCase();
      if (cleanYearWord !== "году") return match;
      const year = parseInt(yearStr, 10);
      const ord = integerToOrdinalBelarusian(year, "dat");
      return `${ord}${sp}${yearWord}`;
    }
  );

  // г) "133 годзе" / "133 годам" (месны / творны склон без прыназоўніка)
  res = res.replace(
    /(?<![\p{L}\p{N}])(\d{1,4})(\s+)([\p{L}\u0300\u0301\u00B4]+)(?![\p{L}\p{N}])/gu,
    (match, yearStr, sp, yearWord) => {
      const cleanYearWord = yearWord.replace(/[\u0300\u0301\u00B4]/g, "").toLowerCase();
      if (cleanYearWord !== "годзе" && cleanYearWord !== "годам") return match;
      const year = parseInt(yearStr, 10);
      const ord = integerToOrdinalBelarusian(year, "loc");
      return `${ord}${sp}${yearWord}`;
    }
  );

  // д) "2024 года" / "133 года" / "1991 года" / "1986 г."
  res = res.replace(
    /(?<![\p{L}\p{N}])(\d{1,4})(\s*)([\p{L}\u0300\u0301\u00B4]+)(\.?)(?![\p{L}\p{N}])/gu,
    (match, yearStr, sp, yearWord, dot) => {
      const baseWord = yearWord.replace(/[\u0300\u0301\u00B4]/g, "").toLowerCase();
      const isAbbr = baseWord + dot === "г.";
      const isHoda = baseWord === "года" && yearStr.length >= 3;
      if (!isAbbr && !isHoda) return match;
      const year = parseInt(yearStr, 10);
      const ord = integerToOrdinalBelarusian(year, "gen");
      const sep = sp || " ";
      const outWord = isAbbr ? "года" : `${yearWord}${dot}`;
      return `${ord}${sep}${outWord}`;
    }
  );

  // е) "133 год" / "2024 год" / "33 год" ("сто трыццаць трэці год")
  res = res.replace(
    /(?<![\p{L}\p{N}])(\d{1,4})(\s+)([\p{L}\u0300\u0301\u00B4]+)(?![\p{L}\p{N}])/gu,
    (match, yearStr, sp, yearWord) => {
      const cleanYearWord = yearWord.replace(/[\u0300\u0301\u00B4]/g, "").toLowerCase();
      if (cleanYearWord !== "год") return match;
      const year = parseInt(yearStr, 10);
      const lastOne = year % 10;
      const lastTwo = year % 100;
      const isThreeOrFourDigit = yearStr.length >= 3;
      const isUnambiguousOrdinal = lastOne >= 2 && lastOne <= 4 && (lastTwo < 12 || lastTwo > 14);
      if (!isThreeOrFourDigit && !isUnambiguousOrdinal) return match;
      const ord = integerToOrdinalBelarusian(year, "nom");
      return `${ord}${sp}${yearWord}`;
    }
  );

  // 5. Адсоткі: "50%" -> "пяцьдзясят працэнтаў"
  res = res.replace(/(?<![\p{L}\p{N}])(\d+)%/gu, (_match, nStr) => {
    const num = parseInt(nStr, 10);
    const words = integerToCardinalBelarusian(num);
    const lastTwo = num % 100;
    const lastOne = num % 10;
    let unit = "працэнтаў";
    if (lastTwo < 11 || lastTwo > 19) {
      if (lastOne === 1) unit = "працэнт";
      else if (lastOne >= 2 && lastOne <= 4) unit = "працэнты";
    }
    return `${words} ${unit}`;
  });

  // 6. Дзесятковыя дробы: "3,5" / "3.5"
  res = res.replace(/(?<![\p{L}\p{N}])(\d+)[.,](\d+)(?![\p{L}\p{N}])/gu, (_match, wholeStr, fracStr) => {
    const whole = parseInt(wholeStr, 10);
    const wholeWord = integerToCardinalBelarusian(whole);
    const frac = parseInt(fracStr, 10);
    const fracWord = integerToCardinalBelarusian(frac);
    return `${wholeWord} і ${fracWord}`;
  });

  // 7. Звычайныя асобныя лічбы (любыя лічбы, што засталіся):
  res = res.replace(/(?<![\p{L}\p{N}])\d+(?![\p{L}\p{N}])/gu, (match) => {
    const num = parseInt(match, 10);
    if (isNaN(num)) return match;
    return integerToCardinalBelarusian(num);
  });

  return res;
}
