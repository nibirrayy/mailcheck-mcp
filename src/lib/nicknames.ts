const NICKNAMES: Record<string, string[]> = {
  alexander: ["alex"],
  andrew: ["andy", "drew"],
  anthony: ["tony"],
  benjamin: ["ben"],
  christopher: ["chris"],
  daniel: ["dan", "danny"],
  david: ["dave"],
  edward: ["ed", "ted"],
  elizabeth: ["liz", "beth"],
  frederick: ["fred", "freddy"],
  gregory: ["greg"],
  henry: ["hank"],
  james: ["jim", "jimmy"],
  jennifer: ["jen", "jenny"],
  jessica: ["jess"],
  joseph: ["joe", "joey"],
  katherine: ["kate", "kathy", "kat"],
  lawrence: ["larry"],
  margaret: ["maggie", "meg"],
  matthew: ["matt"],
  michael: ["mike"],
  nicholas: ["nick"],
  patricia: ["pat"],
  patrick: ["pat"],
  raymond: ["ray"],
  richard: ["rich", "rick"],
  robert: ["rob", "bob"],
  samuel: ["sam"],
  stephen: ["steve"],
  steven: ["steve"],
  theodore: ["ted", "teddy"],
  thomas: ["tom", "tommy"],
  timothy: ["tim"],
  victoria: ["vicky"],
  william: ["will", "bill", "billy"],
};

export function getNicknames(name: string): string[] {
  const lower = name.toLowerCase().replace(/[^a-z]/g, "");
  const nicks = NICKNAMES[lower];
  if (!nicks) return [lower];
  return [lower, ...nicks];
}
