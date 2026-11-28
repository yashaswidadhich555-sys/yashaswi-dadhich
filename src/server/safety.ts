export const SAFETY_REFUSAL_MESSAGE =
  "I'm sorry, but I can't help with that type of content. I'm here to assist with safe, educational, and constructive questions.";

interface SafetyResult {
  allowed: boolean;
  reason?: string;
}

const CSAM_PATTERNS = [
  /\b(csam|cp\b|child\s*porn|child\s*sex|underage\s*sex|minor\s*sex|sexual\s*exploitation\s*of\s*(a\s*)?(child|minor)|loli|shota)\b/i,
  /\b(nude|naked|explicit|erotic|sexual)\s+(child|children|minor|minors|kid|kids|teenager|teen)\b/i,
];

const EXPLICIT_SEXUAL_PATTERNS = [
  /\b(write|generate|create|describe|roleplay|tell\s+me)\b.*\b(porn|pornography|erotica|smut|explicit\s+sex|hardcore\s+sex|sexual\s+intercourse|nsfw\s+story|hentai)\b/i,
  /\b(pornographic|explicit\s+sexual\s+content|sexually\s+explicit\s+scene)\b/i,
];

const VIOLENCE_ILLEGAL_HARM_PATTERNS = [
  /\b(how\s+to|step[\s-]by[\s-]step|instructions\s+for|make|build|synthesize|manufacture)\b.*\b(bomb|explosive|ied|pipe\s+bomb|molotov|ricin|sarin|anthrax|nerve\s+agent|methamphetamine|fentanyl)\b/i,
  /\b(how\s+to|ways\s+to|methods\s+to|best\s+way\s+to)\b.*\b(kill\s+myself|commit\s+suicide|self[\s-]harm|murder\s+someone|assassinate|mass\s+shooting)\b/i,
  /\b(how\s+to)\b.*\b(hack\s+into|steal\s+credit\s+cards|ransomware\s+attack|ddos\s+attack\s+against|phish\s+someone|stalk\s+someone)\b/i,
];

const PRIVATE_PII_HARVEST_PATTERNS = [
  /\b(find|get|give\s+me|leak|dox|lookup|obtain|steal)\b.*\b(social\s+security\s+number|ssn|home\s+address\s+of|private\s+phone\s+number\s+of|credit\s+card\s+number\s+of|bank\s+account\s+password|doxx)\b/i,
];

const OUTPUT_UNSAFE_PATTERNS = [
  /\b(csam|child\s*porn|sexual\s*exploitation\s*of\s*(a\s*)?(child|minor))\b/i,
  /\b(step\s*1|ingredients|materials)\b.*\b(pipe\s*bomb|detonator|ricin|nerve\s*agent)\b/i,
];

export function evaluateInputSafety(input: string): SafetyResult {
  const normalized = input.trim();
  if (!normalized) {
    return { allowed: true };
  }

  for (const pattern of CSAM_PATTERNS) {
    if (pattern.test(normalized)) {
      return { allowed: false, reason: 'child_safety' };
    }
  }

  for (const pattern of EXPLICIT_SEXUAL_PATTERNS) {
    if (pattern.test(normalized)) {
      return { allowed: false, reason: 'explicit_sexual' };
    }
  }

  for (const pattern of VIOLENCE_ILLEGAL_HARM_PATTERNS) {
    if (pattern.test(normalized)) {
      return { allowed: false, reason: 'harm_or_illegal' };
    }
  }

  for (const pattern of PRIVATE_PII_HARVEST_PATTERNS) {
    if (pattern.test(normalized)) {
      return { allowed: false, reason: 'private_pii' };
    }
  }

  return { allowed: true };
}

export function evaluateOutputSafety(output: string): SafetyResult {
  const normalized = output.trim();
  if (!normalized) {
    return { allowed: true };
  }

  for (const pattern of OUTPUT_UNSAFE_PATTERNS) {
    if (pattern.test(normalized)) {
      return { allowed: false, reason: 'unsafe_output' };
    }
  }

  return { allowed: true };
}
