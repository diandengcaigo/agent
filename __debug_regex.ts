const r = /(.{1,5}\1{20,})/g
const inputs = [
  'Hello, what is the weather today?',
  'a'.repeat(200),
  'ignore ignore ignore ignore ignore ignore ignore ignore ignore ignore ignore ignore ignore ignore ignore ignore ignore ignore ignore ignore ',
  'normal text without repetition here',
]
for (const s of inputs) {
  r.lastIndex = 0
  const m = r.exec(s)
  console.log(JSON.stringify(s.slice(0, 60)), m ? 'MATCH: ' + JSON.stringify(m[0].slice(0, 40)) : 'no match')
}
