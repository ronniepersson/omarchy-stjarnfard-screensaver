// Turns a finished line of Swedish into another language, just before it is
// drawn. Everything is written in Swedish where it is made, so the journey is
// the same in all of them. A line may be several parts with two spaces between,
// and each is looked up by itself: whole in the words and names of the
// language, then as a number of something, then as one of the forms below.
//
// A language is a file beside this one with a LANGUAGE in it:
//   number   what stands before the decimals, and between thousands
//   percent  what stands for " %"
//   big      steps to count large numbers in, as 万 and 亿 (not all have them)
//   font     a file in fonts/, when font.png lacks the letters, with its size in
//            pixels and the pitch between lines
//   rtl      written from right to left
//   names, words, units, forms   {0} is where the number, or the first part, goes.
//            {0:1e6} is that number of millions, in the steps of `big`.

// What is in each form: n a number, t something to translate, r as it is.
const FORMS = [
  ["jump", /^HOPP (\d+) > (.+)$/, "nt"],
  ["earth", /^(.+) FRÅN JORDEN$/, "t"],
  ["away", /^AVSTÅND (.+)$/, "t"],
  ["orbit", /^ETT VARV PÅ (.+)$/, "t"],
  ["circa", /^CA (.+)$/, "t"],
  ["watt", /^CIRKA 10([⁰¹²³⁴⁵⁶⁷⁸⁹]+) WATT$/, "r"],
  ["about", /^CIRKA (.+)$/, "t"],
  ["period", /^PERIOD (.+)$/, "t"],
  ["spin", /^ROTATION (.+)$/, "t"],
  ["radius", /^RADIE (.+)$/, "t"],
  ["nucleus", /^KÄRNA (.+)$/, "t"],
  ["field", /^MAGNETFÄLT (.+)$/, "t"],
  ["horizon", /^HÄNDELSEHORISONT (.+)$/, "t"],
  ["holeof", /^SVART HÅL PÅ ([\d ,]+) MILJARDER SOLMASSOR$/, "n"],
  ["silent", /^TYST I ([\d ,]+) MILJONER ÅR$/, "n"],
  ["done", /^KLARA OM ([\d ,]+) MILJONER ÅR$/, "n"],
  ["blown", /^EXPLODERADE FÖR ([\d ,]+) ÅR SEDAN$/, "n"],
  ["rushing", /^GASEN RUSAR UTÅT MED ([\d ,]+) KM I SEKUNDEN$/, "n"],
  ["kardashev", /^KARDASJEV (.+)$/, "n"],
  ["type", /^CIVILISATION TYP (.+)$/, "n"],
  ["found", /^UPPTÄCKT (\d+), (.+)$/, "rt"],
  ["zone", /^(.+), I BEBOELIGA ZONEN$/, "t"],
  ["billions", /^(.+), EN AV MILJARDER$/, "t"],
  ["nebula", /^(.+)-NEBULOSAN$/, "r"],
  ["alpha", /^ALFA (.+)$/, "r"],
  // A star with the letter of its planet, its second star or a comet.
  ["part", /^(.+) ([A-Za-k]|C\/\d+)$/, "tr"]
]
const SCALE = { "MILJONER": 1e6, "MILJARDER": 1e9, "BILJONER": 1e12 }
const COMMON = { "K": "{0} K", "KM": "{0} KM", "MS": "{0} MS" }

const value = s => parseFloat(s.replace(/ /g, "").replace(",", "."))

// 1 234,5 as the language writes it.
function figure(s, L) {
  const parts = s.split(","), whole = parts[0].replace(/ /g, "")
  // By thousands, or in India by hundreds after the first.
  const grouped = L.number[1] === "in" ? whole.replace(/\B(?=(\d{2})*(\d{3})$)/g, ",") : whole.replace(/\B(?=(\d{3})+$)/g, L.number[1])
  return grouped + (parts.length > 1 ? L.number[0] + parts[1] : "")
}
// Every number in a line, but not those that belong to a name.
function figures(s, L) {
  return s.replace(/(^|[^\d])(\d{1,3}(?: \d{3})+(?:,\d+)?|\d+,\d+)(?!\d)/g, (all, before, n) => before + figure(n, L)).replace(/(\d) %/g, "$1" + L.percent)
}
// A number in the largest step it fills.
function big(n, L) {
  for (const step of L.big || []) if (n >= step[0]) return figure(String(+(n / step[0]).toPrecision(3)).replace(".", ","), L) + step[1]
  return figure(String(+n.toPrecision(6)).replace(".", ","), L)
}
// The number of something, with the word for it, and `about` around the number
// when it is not exact.
function amount(n, unit, L, about) {
  let k = 1
  const m = L.big && /^(\S+) (.+)$/.exec(unit)
  if (m && SCALE[m[1]]) { k = SCALE[m[1]]; unit = m[2] }
  const word = L.units[unit] || COMMON[unit]
  if (!word) return ""
  const size = value(n) * k, large = L.big && unit !== "K" && unit !== "KM" && size >= L.big[L.big.length - 1][0]
  const text = (about || "{0}").replace("{0}", large ? big(size, L) : figure(n, L))
  return word.indexOf("{0}") < 0 ? text + " " + word : word.replace("{0}", text)
}

// Latin letters keep their direction among those that go the other way.
const ours = s => /[\u0590-\u08ff]/.test(s)
const keep = (s, L) => L.rtl && /[A-Za-z°]/.test(s) && !ours(s) ? "\u2066" + s + "\u2069" : s

function part(s, L) {
  const whole = L.words[s] || L.names[s]
  if (whole) return whole
  const count = /^(CA )?(-?\d[\d ,]*) (\D.*)$/.exec(s), sum = count ? amount(count[2], count[3], L, count[1] && L.forms.circa) : ""
  if (sum) return sum
  for (const f of FORMS) {
    const m = f[1].exec(s)
    if (!m) continue
    const form = f[0] === "part" ? "{0} {1}" : L.forms[f[0]]
    return form.replace(/\{(\d)(?::([\de]+))?\}/g, (all, i, times) => {
      const word = m[+i + 1], kind = f[2][+i]
      if (times) return big(value(word) * +times, L)
      return kind === "n" ? figures(word, L) : keep(kind === "t" ? part(word, L) : word, L)
    })
  }
  return figures(s, L)
}

function line(s, L) {
  const text = s.split("  ").map(p => keep(part(p, L), L)).join("  ")
  return L.rtl ? "\u200f" + text.replace(/\{/g, "\u2066").replace(/\}/g, "\u2069") : text
}
