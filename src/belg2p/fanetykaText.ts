/**
 * BelG2P FanetykaText
 * Port of org.alex73.fanetyka.impl.FanetykaText
 *
 * Тэкставы канвертар BelG2P:
 * - Разбівае тэкст на словы і знакі прыпынку
 * - Выконвае міжслоўныя фанетычныя пераходы
 * - Генеруе IPA, школьную транскрыпцыю і IPA спецыяльна для TTS (ToStringIPA2TTS)
 */

import { Huk } from './types';
import { WordInitialConverter } from './wordInitialConverter';
import { Fanetyka3 } from './fanetyka3';
import { ToStringIPA, ToStringIPA2TTS, ToStringSkolny } from './toString';

export class FanetykaText {
  ipa: string = '';
  skola: string = '';
  ipa2tts: string = '';

  constructor(text: string) {
    let word = '';
    const words: string[] = [];
    const wordSeps: string[] = [];

    const processWords = (endsWithPunctuation: boolean = false) => {
      if (words.length === 0) return;

      const converters: WordInitialConverter[] = [];
      let nextWord: WordInitialConverter | null = null;
      for (let i = words.length - 1; i >= 0; i--) {
        const isBeforePunct = i === words.length - 1 && endsWithPunctuation;
        const w = new WordInitialConverter(words[i], nextWord, isBeforePunct);
        if (i < words.length - 1 && wordSeps[i]) {
          w.wordContext.spaceAfter = wordSeps[i];
        }
        converters.unshift(w);
        nextWord = w;
      }

      const allHuki: Huk[] = [];
      for (const c of converters) {
        allHuki.push(...c.huki);
      }

      const f = new Fanetyka3(allHuki);
      f.process();

      const trailingSep = wordSeps[words.length - 1] || '';
      this.ipa += f.toString(new ToStringIPA()) + trailingSep;
      this.skola += f.toString(new ToStringSkolny()) + trailingSep;
      this.ipa2tts += f.toString(new ToStringIPA2TTS()) + trailingSep;

      words.length = 0;
      wordSeps.length = 0;
    };

    for (let i = 0; i < text.length; i++) {
      const c = text.charAt(i);
      let letter = this.isLetter(c);
      if (c === '-' && i > 0 && !this.isLetter(text.charAt(i - 1))) {
        letter = false;
      }
      if (letter) {
        word += c;
      } else {
        const isSpace = /\s/.test(c);
        if (word.length > 0) {
          words.push(word);
          word = '';
          if (isSpace) {
            wordSeps[words.length - 1] = c;
          }
        } else if (isSpace) {
          if (words.length > 0) {
            wordSeps[words.length - 1] = (wordSeps[words.length - 1] || '') + c;
          } else {
            this.ipa += c;
            this.skola += c;
            this.ipa2tts += c;
          }
        }
        if (!isSpace) {
          processWords(true);
          this.ipa += c;
          this.skola += c;
          this.ipa2tts += c;
        }
      }
    }

    if (word.length > 0) {
      words.push(word);
    }
    processWords(false);
  }

  private isLetter(c: string): boolean {
    const cl = c.toLowerCase();
    return (
      "ёйцукенгшўзх'фывапролджэячсмітьбюґ|-\u0301" +
      "'`’ʼ" +
      "\u00B4+"
    ).includes(cl);
  }
}
