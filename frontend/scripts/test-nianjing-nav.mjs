// 念经页「找位置」：目录（含短经自动分段）和经文搜索。
import assert from 'node:assert/strict'
import { NIANJING, toUnits, withHeadingLines } from '../src/data/nianjing.js'
import { buildBlocks } from '../src/utils/nianjingLayout.js'
import { buildSearchIndex, buildSections, hitContext, linePreview, searchText, sectionIndexOf } from '../src/utils/nianjingNav.js'

async function load(slug) {
  const s = NIANJING.find((x) => x.slug === slug)
  const d = (await s.load()).default
  const u = toUnits(withHeadingLines(d.lines))
  return { u, blocks: buildBlocks(u.lines) }
}

// 每部经都有目录，至少两项，开始位置依次往后、都在经文里
for (const s of NIANJING) {
  const { u, blocks } = await load(s.slug)
  const secs = buildSections(u.lines, blocks)
  // 只有一句的咒（六字大明咒）不用目录
  if (u.lines.filter((l) => l.end > l.start).length < 2) {
    assert.equal(secs.length, 0)
    continue
  }
  assert.ok(secs.length >= 2, `${s.slug} 目录不到两项`)
  assert.ok(secs.length <= 80, `${s.slug} 目录太长（${secs.length}）`)
  for (let i = 1; i < secs.length; i += 1) assert.ok(secs[i].start > secs[i - 1].start, `${s.slug} 目录没有依次往后`)
  for (const x of secs) {
    assert.ok(x.start >= 0 && x.start < u.chars.length, `${s.slug} 目录位置越界`)
    assert.ok(x.label, `${s.slug} 目录项没有名字`)
  }
}

// 地藏经：仪文篇名 + 十三品 + 卷尾，按顺序都在
{
  const { u, blocks } = await load('dizang')
  const labels = buildSections(u.lines, blocks).map((x) => x.label)
  for (const want of ['香赞', '开经偈', '忉利天宫神通品第一', '嘱累人天品第十三', '回向偈']) assert.ok(labels.includes(want), `地藏经目录缺「${want}」`)
  assert.ok(labels.indexOf('开经偈') < labels.indexOf('忉利天宫神通品第一'))
  assert.ok(labels.indexOf('嘱累人天品第十三') < labels.indexOf('回向偈'))
  // 搜「光目」：有结果，都落在第四品（阎浮众生业感品）
  const idx = buildSearchIndex(u)
  const hits = searchText(idx, '光目')
  assert.ok(hits.length >= 5, '地藏经搜「光目」结果太少')
  const secs = buildSections(u.lines, blocks)
  for (const h of hits) {
    assert.equal(idx.plain.slice(h.u, h.u + 2), '光目')
    assert.equal(secs[sectionIndexOf(secs, h.u)].label, '阎浮众生业感品第四')
  }
  const c = hitContext(idx, hits[0])
  assert.equal(c.hit, '光目')
  // 拼音首字母：dzps = 地藏菩萨
  const py = searchText(idx, 'dzps')
  assert.ok(py.length > 10, '拼音首字母搜不到「地藏菩萨」')
  assert.equal(idx.plain.slice(py[0].u, py[0].u + 4), '地藏菩萨')
  // 一个字母不搜
  assert.equal(searchText(idx, 'd').length, 0)
}

// 心经没有品名：自动分段，用开头几个字当名字
{
  const { u, blocks } = await load('xinjing')
  const secs = buildSections(u.lines, blocks)
  assert.ok(secs.every((x) => x.auto))
  assert.ok(secs[0].label.startsWith('观自在菩萨'))
  assert.ok([...secs[0].label.replace('…', '')].length <= 8)
  assert.equal(linePreview(u.lines[0], 4), '观自在菩…')
}

console.log('nianjing nav ok')
