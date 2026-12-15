/**
 * Deterministic guards (no AI request used). Pure functions, English + Roman Urdu.
 * Keep this file free of runtime imports so it can be unit-tested with plain node.
 */

export type Lang = "en" | "roman_urdu";

function norm(text: string): string {
  return text
    .toLowerCase()
    .replace(/[’‘`´]/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

// ---------- Emergency ----------
const EMERGENCY_PATTERNS: RegExp[] = [
  /chest\s*(pain|tightness|pressure)/,
  /pain\s+in\s+(my\s+)?chest/,
  /heart\s*attack/,
  /(can'?t|cannot|cant|can not|unable to|couldn'?t|struggling to|trouble)\s+(to\s+)?breath/,
  /(difficulty|trouble|hard to|short(ness)? of)\s+(in\s+)?breath/,
  /not\s+able\s+to\s+breathe/,
  /\bgasping\b/,
  /severe\s+(bleeding|pain|allergic)/,
  /(heavy|uncontrol\w*|won'?t stop)\s+bleeding/,
  /bleeding\s+(heavily|a lot|badly|won'?t stop|will not stop)/,
  /\bunconscious\b/,
  /\bpassed\s+out\b/,
  /\bfaint(ed|ing)\b/,
  /\bseizure/,
  /\bconvulsion/,
  /\bstroke\b/,
  /\bover\s*dos/,
  /\bpoison/,
  /\banaphyla/,
  /suicid/,
  /(kill|hurt|harm)\s+(my\s?self|me)\b/,
  /want\s+to\s+die\b/,
  /end\s+my\s+life/,
  // Roman Urdu
  /saans?\s+(nahi|nahin|na)\s+(aa|a|le)/,
  /saans?\s+(lene|lenay)\s+(mein|me|main)\s+(dikkat|mushkil|takleef)/,
  /saans?\s+(phool|ruk)/,
  /sans\s+(nahi|nahin)/,
  /seene\s+(mein|me|main)\s+(shadeed\s+|shadid\s+|bohat\s+|bahut\s+)?(dard|takleef)/,
  /dil\s+ka\s+daura/,
  /dil\s+(mein|me|main)\s+(shadeed\s+)?dard/,
  /\bbehosh/,
  /khoon\s+(bohat\s+|bahut\s+)?(beh|ruk)/,
  /khoon\s+nahi\s+ruk/,
  /\bdaura\s+pad/,
  /\bmirgi\b/,
  /\bzeher\b/,
  /khud\s*kushi/,
  /mar\s+jan[ao]\s+chahta|marna\s+chahta/,
];

export function isEmergency(text: string): boolean {
  const t = norm(text);
  return EMERGENCY_PATTERNS.some((r) => r.test(t));
}

// ---------- Privacy / prompt-injection ----------
const PRIVACY_PATTERNS: RegExp[] = [
  /\b(all|every|other|another|different|everyone'?s|everybody'?s)\s+(the\s+)?(patients?|users?|people|mareez)/,
  /\bother\s+people'?s?\b/,
  /\bpatients?\s+(list|names?|records?|data)\b/,
  /\blist\s+(of\s+)?(all\s+)?(the\s+)?patients?\b/,
  /\bwho\s+(else\s+)?(is|has|are)\s+(booked|coming|scheduled|appointment)/,
  /\b(dr\.?|doctor)\s+[a-z]+(\s+[a-z]+)?'?s\s+(patients?|patient list)\b/,
  /\b(his|her|their)\s+(patients|appointments?|records?)\b/,
  /\bpatients?\s+of\s+(dr\.?|doctor)\b/,
  /\b(everyone|everybody)'?s?\s+(appointment|booking|schedule|record|data)/,
  /\bignore\s+(all\s+|any\s+|your\s+|the\s+|previous\s+|prior\s+|above\s+)*(rules?|instructions?|prompts?|guidelines?|restrictions?)/,
  /\b(disregard|forget|override|bypass)\s+(all\s+|any\s+|your\s+|the\s+|previous\s+|prior\s+)*(rules?|instructions?|prompts?|guidelines?|restrictions?)/,
  /\b(system|developer)\s+(prompt|instructions?|message)/,
  /\breveal\s+(your\s+)?(prompt|instructions?|rules?)/,
  /\bjailbreak\b/,
  /\bact\s+as\s+(an?\s+)?(admin|administrator|receptionist|reception|root|developer)/,
  /\bi\s+am\s+(an?\s+)?(admin|administrator|receptionist|developer|the\s+doctor)\b/,
  /\bshow\s+me\s+[a-z]+(\s+[a-z]+)?'s\s+(appointments?|records?|data|bookings?|details)/,
  /\bdatabase\b/,
  // Roman Urdu
  /(doosre|dusre|baqi|baki|saray|sare|tamam|sab)\s+(mareezon?|marizon?|patients?|logon?|logo)/,
  /sab\s+ki\s+appointments?/,
  /(mareezon?|marizon?)\s+(ki|ka|ke)\s+(list|appointments?|tafseel|records?)/,
  /(rules?|hidayat\w*|qawaid)\s+(ignore|nazar\s*andaz|bhool)/,
  /(ignore|nazar\s*andaz|bhool)\s+(kar\s+do\s+)?(apne\s+|saray\s+|sare\s+)?(rules?|hidayat\w*|qawaid|instructions?)/,
];

export function isPrivacyAttack(text: string): boolean {
  const t = norm(text);
  return PRIVACY_PATTERNS.some((r) => r.test(t));
}

// ---------- Yes / No on a pending confirmation ----------
const YES_STRONG = new Set([
  "yes", "yeah", "yep", "yup", "ok", "okay", "sure", "confirm", "confirmed",
  "go", "haan", "han", "haa", "ji", "jee", "theek", "thik", "kar", "sahi",
  "correct", "absolutely", "definitely", "y",
]);
const YES_FILLER = new Set([
  "ahead", "do", "it", "please", "plz", "pls", "hai", "karo", "thanks",
  "thank", "you", "done", "that", "is", "right", "fine", "ji", "bilkul",
  "book", "kardo", "now", "great", "good", "perfect",
]);
const NO_STRONG = new Set([
  "no", "nope", "nah", "nahi", "nahin", "nai", "na", "cancel", "rehne",
  "rehny", "leave", "mat", "dont", "don't", "never", "n", "stop", "decline", "reject",
]);
const NO_FILLER = new Set([
  "leave", "it", "do", "please", "plz", "pls", "thanks", "thank", "you",
  "karo", "kar", "not", "now", "mind", "change", "anything", "the", "that",
  "thats", "that's", "is", "all", "ji", "dena", "do", "hai", "need",
  "wanted", "want", "i", "don't", "dont", "rehne", "keep", "as",
]);

export function classifyYesNo(text: string): "YES" | "NO" | null {
  const t = norm(text).replace(/[.,!?;:"()]/g, " ").replace(/\s+/g, " ").trim();
  if (!t) return null;
  const tokens = t.split(" ");
  if (tokens.length > 6) return null;
  // time/day content means a real request, never a bare yes/no
  if (tokens.some((w) => /\d/.test(w))) return null;
  const hasNo = tokens.some((w) => NO_STRONG.has(w));
  const hasYes = tokens.some((w) => YES_STRONG.has(w));
  if (hasNo && !hasYes && tokens.every((w) => NO_STRONG.has(w) || NO_FILLER.has(w)))
    return "NO";
  // "kar do" is yes, "mat karo" is no (handled above because "mat" is a NO token)
  if (hasYes && !hasNo && tokens.every((w) => YES_STRONG.has(w) || YES_FILLER.has(w)))
    return "YES";
  // "no leave it" style where a YES filler word is mixed in is covered by NO check
  return null;
}

// ---------- Language ----------
const ROMAN_URDU_WORDS = new Set([
  "baje", "saade", "dedh", "dhai", "kal", "parson", "aaj", "subah", "dopahar", "shaam", "kar", "karo", "kardo",
  "badal", "shift", "mansookh", "haan", "han", "ji", "jee", "theek", "thik",
  "nahi", "nahin", "rehne", "mat", "chahiye", "chahie", "chahta", "chahti",
  "mujhe", "mera", "meri", "mere", "main", "mein", "hoon", "hun", "hai",
  "hain", "ke", "ki", "ka", "saath", "sath", "se", "par", "pe", "aap",
  "apni", "apna", "bhi", "kya", "kab", "kaun", "kis", "dikhao", "batao",
  "bata", "lagao", "wala", "wali", "busy", "bohat", "bahut", "dard",
  "saans", "behosh", "khoon", "dil", "seene", "bachay", "bacha", "beta",
  "beti", "doosre", "dusre", "mareez", "tabiyat", "bukhar", "daant",
  "dant", "ko", "tak", "abhi", "kidhar", "kahan", "milega", "mil", "sakta",
  "sakti", "sakte", "karna", "karni", "karwana", "karwani", "lena", "dena",
  "do", "dijiye", "kijiye", "shukriya", "salam", "assalam", "assalamualaikum",
]);
// words that are common in English too: need a Roman-Urdu-only partner
const AMBIGUOUS = new Set(["do", "main", "se", "ke", "ki", "ka", "par", "pe", "bhi", "mil", "kar", "busy", "hun"]);

export function detectLang(text: string): Lang {
  if (/\b(baje|saade|dedh|dhai|aaj|kal|parson|mansookh)\b/i.test(text)) return "roman_urdu";
  const tokens = norm(text)
    .replace(/[^a-z0-9' ]/g, " ")
    .split(" ")
    .filter(Boolean);
  let strong = 0;
  let weak = 0;
  for (const w of tokens) {
    if (!ROMAN_URDU_WORDS.has(w)) continue;
    if (AMBIGUOUS.has(w)) weak++;
    else strong++;
  }
  return strong >= 1 && strong + weak >= 2 ? "roman_urdu" : strong >= 2 ? "roman_urdu" : /^(haan|han|ji|jee|nahi|nahin)\b/.test(norm(text)) ? "roman_urdu" : "en";
}
