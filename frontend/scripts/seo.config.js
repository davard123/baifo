import { GUIDES } from '../src/data/guides.js'
import { CAISHEN, QIUCAI_ARTICLE, QIUCAI_FAQS } from '../src/data/qiucai.js'
import { CAISHEN_DETAIL, CAISHEN_SLUG } from '../src/data/caishen-detail.js'
import { BUDDHAS } from '../src/data/buddhas.js'
import { NIANJING } from '../src/data/nianjing.js'
import { ANCESTORS } from '../src/data/ancestors.js'
import { TOPICS, getTopicEntries } from '../src/data/topics.js'
import { HOME_ABOUT, HOME_FAQS } from '../src/data/homeContent.js'

export const SITE = {
  name: '求财祈福拜佛网',
  shortName: '求财祈福拜佛网',
  baseUrl: 'https://fopusha.com',
  defaultImage: '/fopusha-share-20260906.png?v=release1',
  defaultLocale: 'zh_CN',
  themeColor: '#2f2216',
  keywords: [
    '拜佛',
    '祈愿',
    '礼佛',
    '在线礼佛',
    '在线拜佛',
    '佛菩萨',
    '释迦牟尼佛',
    '阿弥陀佛',
    '药师佛',
    '弥勒佛',
    '文殊菩萨',
    '普贤菩萨',
    '观音菩萨',
    '地藏菩萨',
    '供花',
    '点灯',
    '上香',
    '回向文',
    '功德回向',
    '拜祭先人',
    '在线祭祖',
    '佛教祈福',
    '海外华人礼佛',
    '海外祭祖',
    '清明网上祭祖',
    '清明在线扫墓',
    '海外华人祭祀',
    '全球华人在线礼佛',
  ],
}


const BUDDHA_WIKI = {
  shakyamuni: 'https://zh.wikipedia.org/wiki/释迦牟尼',
  amitabha: 'https://zh.wikipedia.org/wiki/阿弥陀佛',
  medicine: 'https://zh.wikipedia.org/wiki/药师佛',
  maitreya: 'https://zh.wikipedia.org/wiki/弥勒菩萨',
  manjushri: 'https://zh.wikipedia.org/wiki/文殊菩萨',
  samantabhadra: 'https://zh.wikipedia.org/wiki/普贤菩萨',
  guanyin: 'https://zh.wikipedia.org/wiki/观世音菩萨',
  ksitigarbha: 'https://zh.wikipedia.org/wiki/地藏菩萨',
}

const BUDDHA_WIKIDATA = {
  shakyamuni: 'https://www.wikidata.org/wiki/Q9441',
  amitabha: 'https://www.wikidata.org/wiki/Q236242',
  medicine: 'https://www.wikidata.org/wiki/Q18683181',
  maitreya: 'https://www.wikidata.org/wiki/Q193461',
  manjushri: 'https://www.wikidata.org/wiki/Q471696',
  samantabhadra: 'https://www.wikidata.org/wiki/Q868306',
  guanyin: 'https://www.wikidata.org/wiki/Q193849',
  ksitigarbha: 'https://www.wikidata.org/wiki/Q604687',
}

const BUDDHA_EN = {
  shakyamuni: 'Shakyamuni Buddha',
  amitabha: 'Amitabha Buddha',
  medicine: 'Medicine Buddha (Bhaisajyaguru)',
  maitreya: 'Maitreya Bodhisattva',
  manjushri: 'Manjushri Bodhisattva',
  samantabhadra: 'Samantabhadra Bodhisattva',
  guanyin: 'Guanyin (Avalokitesvara)',
  ksitigarbha: 'Ksitigarbha Bodhisattva',
}

const BUDDHA_LOCATIONS = {
  shakyamuni: '释迦牟尼佛是娑婆世界教主，佛教传统中并不对应单一道场圣地，而是被视为一切佛法修行的根本依止。',
  amitabha: '阿弥陀佛对应西方极乐世界信仰，汉传佛教中常与净土法门和念佛往生的修持传统相联系。',
  medicine: '药师佛对应东方净琉璃世界，汉传佛教礼敬药师佛时，常围绕健康、消灾、延寿与身心安稳发愿。',
  maitreya: '弥勒菩萨现居兜率内院，佛教传统中常与未来下生、慈悲欢喜和希望光明相联系。',
  manjushri: '文殊菩萨在汉传佛教中常与五台山道场相联系，象征大智、善巧与学修精进。',
  samantabhadra: '普贤菩萨在汉传佛教中常与峨眉山道场相联系，象征大行、大愿与实践菩提道。',
  guanyin: '观音菩萨在汉传佛教中常与普陀山道场相联系，最常见的主题是慈悲救苦、护念平安与寻声应愿。',
  ksitigarbha: '地藏菩萨在汉传佛教中常与九华山道场相联系，常见礼敬主题包括超荐回向、追思先人和救度亡灵。',
}

const HOWTO_META = {
  'how-to-worship-buddha': {
    totalTime: 'PT10M',
    supply: ['清净之心', '祈愿内容'],
  },
  'offering-flowers': {
    totalTime: 'PT5M',
    supply: ['鲜花', '供养之心'],
  },
  'offering-light': {
    totalTime: 'PT5M',
    supply: ['灯烛或灯明', '祈愿内容'],
  },
  'offering-incense': {
    totalTime: 'PT5M',
    supply: ['清香', '恭敬之心'],
  },
  'how-to-dedicate-merit': {
    totalTime: 'PT5M',
    supply: ['回向对象', '回向内容'],
  },
}

export function withTrailingSlash(pagePath) {
  if (!pagePath || pagePath === '/') return '/'
  return pagePath.endsWith('/') ? pagePath : `${pagePath}/`
}

function absoluteUrl(pagePath) {
  return `${SITE.baseUrl}${withTrailingSlash(pagePath)}`
}

export function canonicalUrl(pagePath) {
  return absoluteUrl(pagePath)
}

function orgRef() {
  return {
    '@type': 'Organization',
    '@id': `${SITE.baseUrl}/#organization`,
    name: '求财祈福拜佛网',
    alternateName: ['fopusha.com', 'Fopusha'],
    url: SITE.baseUrl,
  }
}

function publisherRef() {
  return {
    '@type': 'Organization',
    '@id': `${SITE.baseUrl}/#organization`,
    name: '求财祈福拜佛网',
    url: SITE.baseUrl,
    logo: {
      '@type': 'ImageObject',
      url: `${SITE.baseUrl}/fopusha-icon-20260908.svg`,
    },
  }
}

function buildSpeakable(cssSelector) {
  return {
    '@type': 'SpeakableSpecification',
    cssSelector,
  }
}

function breadcrumb(items) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  }
}

export function buildWebPageSchema({
  path,
  name,
  description,
  breadcrumbItems,
  about,
  selectors = ['h1', '.hero-text', '.copy-section p:first-child'],
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    '@id': `${absoluteUrl(path)}#webpage`,
    name,
    url: absoluteUrl(path),
    description,
    inLanguage: 'zh-CN',
    isPartOf: { '@id': `${SITE.baseUrl}/#website` },
    breadcrumb: breadcrumb(breadcrumbItems),
    about,
    mainEntity: about,
    speakable: buildSpeakable(selectors),
  }
}

// 常见问答 → FAQPage；预渲染时也会把问答写进静态 HTML，爬虫和 AI 不执行 JS 也能读到
export function buildFaqSchema(path, faqs = []) {
  if (!faqs || !faqs.length) return null
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    '@id': `${absoluteUrl(path)}#faq`,
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.q,
      acceptedAnswer: { '@type': 'Answer', text: faq.a },
    })),
  }
}

export function buildArticleSchema({
  type = 'Article',
  idSuffix = 'article',
  path,
  headline,
  name,
  description,
  about,
  step,
  articleBody,
  dateModified,
  citation,
  totalTime,
  supply,
  tool,
}) {
  return {
    '@context': 'https://schema.org',
    '@type': type,
    '@id': `${absoluteUrl(path)}#${idSuffix}`,
    headline,
    name,
    url: absoluteUrl(path),
    description,
    inLanguage: 'zh-CN',
    author: orgRef(),
    publisher: publisherRef(),
    isPartOf: { '@id': `${SITE.baseUrl}/#website` },
    mainEntityOfPage: { '@id': `${absoluteUrl(path)}#webpage` },
    about,
    ...(articleBody ? { articleBody } : {}),
    ...(dateModified ? { dateModified } : {}),
    ...(citation?.length ? { citation } : {}),
    ...(step ? { step } : {}),
    ...(totalTime ? { totalTime } : {}),
    ...(supply
      ? {
          supply: supply.map((item) => ({
            '@type': 'HowToSupply',
            name: item,
          })),
        }
      : {}),
    ...(tool
      ? {
          tool: tool.map((item) => ({
            '@type': 'HowToTool',
            name: item,
          })),
        }
      : {}),
  }
}

function homePage() {
  return {
    path: '/',
    title: '求财祈福拜佛网｜在线拜佛礼佛、诵经念经，网上拜财神与祭祖',
    description: '在线拜佛礼佛：释迦牟尼佛、阿弥陀佛、药师佛、弥勒佛、文殊菩萨、普贤菩萨、观音菩萨、地藏菩萨八位佛菩萨，上香、点灯、献花、供果，写下祈愿与回向。也可以跟着拼音诵经念经、网上拜八位财神、为亲人设牌位网上祭祖。适合海外华人。',
    heading: '礼佛祈愿',
    summary: '在线礼佛：选一位佛菩萨，上香、点灯、献花、供果，叩拜、绕佛，写下祈愿与回向。也可以跟着拼音诵经念经，网上拜财神领一张求财祝福卡，或为思念的亲人设立牌位网上祭祖。',
    image: SITE.defaultImage,
    schema: [
      {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        '@id': `${SITE.baseUrl}/#website`,
        name: SITE.name,
        alternateName: ['fopusha.com', 'Fopusha'],
        url: absoluteUrl('/'),
        inLanguage: 'zh-CN',

      },
      {
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        '@id': `${SITE.baseUrl}/#webapp`,
        name: '求财祈福拜佛网',
        url: absoluteUrl('/'),
        applicationCategory: 'LifestyleApplication',
        operatingSystem: 'Web',
        inLanguage: 'zh-CN',
        description: '求财祈福拜佛网（fopusha.com）是一个中文在线礼佛网站：可以在线拜佛，供花、点灯、上香，跟着拼音诵经念经，也可以网上拜财神、为亲人祭祖追思。并整理礼佛步骤与佛教主题说明。',
      },
      {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        '@id': `${absoluteUrl('/')}#collection`,
        name: SITE.name,
        url: absoluteUrl('/'),
        description: '求财祈福拜佛网（fopusha.com）是一个中文在线礼佛网站：可以在线拜佛，供花、点灯、上香，跟着拼音诵经念经，也可以网上拜财神、为亲人祭祖追思。',
        inLanguage: 'zh-CN',
        speakable: buildSpeakable(['h1', '.hero-text', '.copy-section p:first-child']),
        mainEntity: {
          '@type': 'ItemList',
          itemListElement: BUDDHAS.map((item, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            url: absoluteUrl(`/buddha/${item.slug}`),
            name: item.name,
          })),
        },
      },
    ],
  }
}

// 关于本站：网站是什么、有哪些功能、常见问题。2026-11-09 从首页搬出来（David：首页不要堆说明文字）。
function aboutPage() {
  const path = '/about'
  const heading = '关于求财祈福拜佛网'
  return {
    path,
    title: '关于求财祈福拜佛网（fopusha.com）｜网站介绍与常见问题',
    description: HOME_ABOUT[0],
    heading,
    summary: HOME_ABOUT[0],
    image: SITE.defaultImage,
    schema: [
      buildWebPageSchema({
        path,
        name: heading,
        description: HOME_ABOUT[0],
        breadcrumbItems: [
          { name: SITE.shortName, path: '/' },
          { name: '关于本站', path },
        ],
        about: { '@type': 'Thing', name: SITE.name, description: HOME_ABOUT[0] },
        selectors: ['h1', '.about-text'],
      }),
      buildArticleSchema({
        path,
        idSuffix: 'about',
        headline: heading,
        name: heading,
        description: HOME_ABOUT[0],
        articleBody: HOME_ABOUT.join('\n'),
      }),
      buildFaqSchema(path, HOME_FAQS),
    ].filter(Boolean),
  }
}

function buddhaPage(item) {
  const sameAs = [BUDDHA_WIKI[item.slug], BUDDHA_WIKIDATA[item.slug]].filter(Boolean)
  const about = {
    '@type': 'Thing',
    name: item.name,
    description: item.desc,
    alternateName: BUDDHA_EN[item.slug],
    sameAs,
  }

  return {
    path: `/buddha/${item.slug}`,
    title: item.seoTitle || `${item.namo} | 在线礼佛祈愿`,
    description: item.seoDescription || `虔诚礼敬${item.name}，${item.subtitle}。${item.desc}在线发愿祈福，功德回向一切众生。`,
    heading: item.namo,
    summary: `${item.title}，${item.subtitle}。`,
    image: item.image,
    schema: [
      buildWebPageSchema({
        path: `/buddha/${item.slug}`,
        name: item.namo,
        description: item.desc,
        breadcrumbItems: [
          { name: '求财祈福拜佛网', path: '/' },
          { name: item.name, path: `/buddha/${item.slug}` },
        ],
        about,
        selectors: ['h1', '.hero-text', '.copy-section p:first-child', 'article.faq-item'],
      }),
      buildArticleSchema({
        path: `/buddha/${item.slug}`,
        headline: item.namo,
        name: `${item.name}礼佛指南`,
        description: item.desc,
        about,
        articleBody: `在${item.name}页面，可在线完成供花、点灯、上香，并填写祈愿内容、提交功德回向；适合日常礼佛、节日礼敬与发愿祈福。`,
      }),
      {
        '@context': 'https://schema.org',
        '@type': 'DefinedTerm',
        name: item.name,
        alternateName: BUDDHA_EN[item.slug],
        description: item.desc,
        inDefinedTermSet: { '@type': 'DefinedTermSet', name: '佛教词汇' },
        sameAs,
      },

    ],
  }
}

function ancestorsPage() {
  return {
    path: '/ancestors',
    title: '拜祭先人 | 在线祭拜先人',
    description: '网上祭祖、在线追思先人：可选择父亲、母亲、祖父母、配偶、子女或历代祖先牌位，上香、献花、供果、写追思并功德回向，祈愿先人安息、庇佑后代。适合清明、中元、冬至无法回乡扫墓的海外华人。',
    heading: '拜祭先人',
    summary: '在线祭祖追思页面，覆盖先父、先母、祖父、祖母、列祖列宗、亡偶、亡子女与一切亡灵。',
    image: '/ancestors/ancestors-20260906.webp?v=release1',
    schema: [
      buildWebPageSchema({
        path: '/ancestors',
        name: '拜祭先人',
        description: '在线祭祖、追思祖先、超荐亡灵的页面集合。',
        breadcrumbItems: [
          { name: '求财祈福拜佛网', path: '/' },
          { name: '拜祭先人', path: '/ancestors' },
        ],
        about: {
          '@type': 'Thing',
          name: '在线祭祖',
          description: '在线祭祖、追思祖先、先人牌位选择与功德回向。',
        },
        selectors: ['h1', '.hero-text', '.copy-section p:first-child', 'article.faq-item'],
      }),
      {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        '@id': `${absoluteUrl('/ancestors')}#collection`,
        name: '拜祭先人',
        url: absoluteUrl('/ancestors'),
        description: '在线祭拜先人、追思祖先、超荐亡灵的页面集合。',
        inLanguage: 'zh-CN',
        speakable: buildSpeakable(['h1', '.hero-text', '.copy-section p:first-child', 'article.faq-item']),
        mainEntity: {
          '@type': 'ItemList',
          itemListElement: ANCESTORS.map((item, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            url: absoluteUrl(`/ancestor/${item.slug}`),
            name: item.name,
          })),
        },
      },

    ],
  }
}

function ancestorPage(item) {
  const about = {
    '@type': 'Thing',
    name: item.name,
    description: item.desc,
  }

  return {
    path: `/ancestor/${item.slug}`,
    title: `${item.name}祭拜 | 在线祭拜先人`,
    description: `虔诚祭拜${item.name}，${item.subtitle}。${item.desc}在线发愿，功德回向先人。`,
    heading: item.title,
    summary: `${item.title}，${item.subtitle}。`,
    image: item.image,
    schema: [
      buildWebPageSchema({
        path: `/ancestor/${item.slug}`,
        name: `${item.name}祭拜`,
        description: item.desc,
        breadcrumbItems: [
          { name: '求财祈福拜佛网', path: '/' },
          { name: '拜祭先人', path: '/ancestors' },
          { name: item.name, path: `/ancestor/${item.slug}` },
        ],
        about,
        selectors: ['h1', '.hero-text', '.copy-section p:first-child', 'article.faq-item'],
      }),
      buildArticleSchema({
        path: `/ancestor/${item.slug}`,
        headline: `${item.name}祭拜`,
        name: `${item.name}祭祖说明`,
        description: item.desc,
        about,
      }),

    ],
  }
}

function guidePage({ slug, title, description, heading }) {
  const pagePath = `/guide/${slug}`
  const content = GUIDES[slug]
  // seoTitle：<title> 用的完整标题；title 是页面顶部路径条里的短名
  title = content.seoTitle || content.title
  heading = content.heading
  description = content.description
  const faqs = content.faqs
  const isMemorialGuide = slug === 'ancestors'
  const about = {
    '@type': 'Thing',
    name: heading,
    description,
  }

  return {
    path: pagePath,
    title,
    description,
    heading,
    summary: description,
    image: SITE.defaultImage,
    schema: [
      buildWebPageSchema({
        path: pagePath,
        name: heading,
        description,
        breadcrumbItems: [
          { name: SITE.shortName, path: '/' },
          { name: heading, path: pagePath },
        ],
        about,
        selectors: ['h1', '.hero-text', '.copy-section p:first-child', 'article.faq-item'],
      }),
      buildArticleSchema({
        path: pagePath,
        headline: heading,
        name: title,
        description,
        about,
        articleBody: content.sections.flatMap(section => [section.title, ...section.paragraphs]).join("\n"),
      }),
      !isMemorialGuide && buildFaqSchema(pagePath, faqs),
    ].filter(Boolean),
  }
}

function topicPage({ path, slug }) {
  const topic = TOPICS[slug]
  const about = {
    '@type': 'Thing',
    name: topic.heading,
    description: topic.description,
  }

  return {
    path,
    title: topic.title,
    description: topic.description,
    heading: topic.heading,
    summary: topic.intro,
    image: SITE.defaultImage,
    schema: [
      buildWebPageSchema({
        path,
        name: topic.heading,
        description: topic.description,
        breadcrumbItems: [
          { name: SITE.shortName, path: '/' },
          { name: topic.heading, path },
        ],
        about,
        selectors: ['h1', '.hero-text', '.copy-section p:first-child', 'article.faq-item'],
      }),
      buildArticleSchema({
        type: 'Article',
        idSuffix: 'main',
        path,
        headline: topic.heading,
        name: topic.title,
        description: topic.description,
        about,

        articleBody: (topic.sections || [])
          .flatMap((section) => [section.title, ...(section.paragraphs || [])])
          .filter(Boolean)
          .join('\n'),
        dateModified: topic.updated,
        citation: topic.sources?.map((source) => source.url),
      }),
      buildFaqSchema(path, topic.faqs),
    ].filter(Boolean),
  }
}


function qiucaiPage() {
  const path = '/qiucai'
  const heading = '网上求财祈福 · 在线拜财神'
  const description = '网上求财、网上祈福，在线拜财神：选择五路财神、关公、文财神、赵公明、福星、禄星、寿星或黄财神，上香、点灯、献元宝、投金币、摇钱树，写下求财心愿，领取专属求财祝福卡。'
  const about = { '@type': 'Thing', name: '求财祈福', description }
  return {
    path,
    title: '网上求财祈福｜在线拜财神、求财运求福寿',
    description,
    heading,
    summary: '不用跑庙，网上求财、网上祈福几分钟就能完成：选一位财神，上香、点灯、供果、献元宝，再投金币、摇钱树，写下你的求财心愿，领一张专属求财祝福卡。',
    image: '/qiucai/caishen-hero.webp',
    schema: [
      buildWebPageSchema({
        path,
        name: heading,
        description,
        breadcrumbItems: [
          { name: SITE.shortName, path: '/' },
          { name: '求财祈福', path },
        ],
        about,
        selectors: ['h1', '.hero-text', '.copy-section p:first-child', 'article.faq-item'],
      }),
      buildArticleSchema({
        path,
        headline: heading,
        name: '求财祈福',
        description,
        about,
        articleBody: [
          ...QIUCAI_ARTICLE.flatMap((block) => [block.title, ...block.paragraphs]),
          ...CAISHEN.map((item) => `${item.name}（${item.title}）：${item.desc}`),
        ].join('\n'),
      }),
      buildFaqSchema(path, QIUCAI_FAQS),
    ].filter(Boolean),
  }
}

function caishenPage(item) {
  const path = `/qiucai/${CAISHEN_SLUG[item.key]}`
  const info = CAISHEN_DETAIL[item.key]
  const heading = `在线拜${item.name}`
  const about = { '@type': 'Thing', name: item.name, description: item.desc }
  return {
    path,
    title: info.title,
    description: info.description,
    heading,
    summary: info.intro,
    image: item.image ? item.image.replace(/\?.*$/, '') : '/qiucai/caishen-hero.webp',
    schema: [
      buildWebPageSchema({
        path,
        name: heading,
        description: info.description,
        breadcrumbItems: [
          { name: SITE.shortName, path: '/' },
          { name: '求财祈福', path: '/qiucai' },
          { name: item.name, path },
        ],
        about,
        selectors: ['h1', '.hero-text', '.copy-section p:first-child', 'article.faq-item'],
      }),
      buildArticleSchema({
        path,
        headline: heading,
        name: info.title,
        description: info.description,
        about,
        articleBody: info.sections.flatMap((block) => [block.title, ...block.paragraphs]).join('\n'),
      }),
      buildFaqSchema(path, info.faqs),
    ].filter(Boolean),
  }
}

function simpleEntryPage({ path, title, description, heading, summary, crumb, about }) {
  return {
    path,
    title,
    description,
    heading,
    summary,
    image: SITE.defaultImage,
    schema: [
      buildWebPageSchema({
        path,
        name: crumb,
        description,
        breadcrumbItems: [
          { name: '求财祈福拜佛网', path: '/' },
          { name: crumb, path },
        ],
        about: { '@type': 'Thing', name: crumb, description: about },
        selectors: ['h1'],
      }),
    ],
  }
}

function lifoPage() {
  return simpleEntryPage({
    path: '/lifo',
    title: '在线礼佛 | 释迦牟尼佛、阿弥陀佛、药师佛、观音、地藏等八位佛菩萨，供花点灯上香',
    description: '在线礼佛入口：释迦牟尼佛、阿弥陀佛、药师佛、弥勒佛、文殊菩萨、普贤菩萨、观音菩萨、地藏菩萨。选一位佛菩萨，供花、点灯、上香，写下祈愿与回向。免费、不用注册。',
    heading: '礼佛祈愿：八位佛菩萨',
    summary: BUDDHAS.map((b) => `${b.name}（${b.subtitle}）`).join('；') + '。',
    crumb: '礼佛',
    about: '礼敬佛菩萨、供养与回向。',
  })
}

function qifuPage() {
  return simpleEntryPage({
    path: '/qifu',
    title: '网上祈福池 | 求财、求健康、求平安、求学业、求姻缘，写下心愿祈福',
    description: '网上祈福池：求财、求宅运、求健康、求平安、求学业、求长寿、求姻缘、求子嗣、求消灾、求功名、求福禄、求家亲十二项，选一项写下给自己或家人的心愿。免费、不用注册。',
    heading: '祈福池：选一项心愿，写下祝愿',
    summary: '十二项祈福：求财、求宅运、求健康、求平安、求学业、求长寿、求姻缘、求子嗣、求消灾、求功名、求福禄、求家亲。',
    crumb: '祈福池',
    about: '为自己或家人写下祝愿的祈福方式。',
  })
}

// 念经板块：自己看拼音（繁体页看注音）出声念，页面听声音跟上。
// 预渲染时经文全文也写进 HTML（scripts/prerender.js 按 nianjingSlug 取经文）。
// hantCopy：繁体页专用的标题和说明（写简体，预渲染和运行时再转繁体）；繁体页标注音，简体页标拼音。
function nianjingListPage() {
  const path = '/nianjing'
  const description = '心经、大悲咒、楞严咒、往生咒、六字大明咒、金刚经、地藏经、药师经、普贤行愿品、八大人觉经、仁王护国经等十五部经咒，每个字都标拼音。自己出声念，手机听你的声音，念到哪一句就亮到哪一句；也能自动滚动、手动翻页，可配木鱼或佛乐。免费、不用注册，声音不上传。'
  return {
    path,
    title: '在线念经 | 经文带拼音，念到哪里走到哪里（心经、大悲咒、金刚经、地藏经）',
    description,
    heading: '在线念经：经文带拼音，念到哪里走到哪里',
    summary: NIANJING.map((s) => `${s.title}（${s.note}）`).join('；') + '。',
    hantCopy: {
      title: '在线念经 | 经文全文附注音，念到哪里走到哪里（心经、大悲咒、普门品、地藏经）',
      description: '心经、大悲咒、楞严咒、往生咒、六字大明咒、普门品、金刚经、地藏经、药师经、普贤行愿品、八大人觉经、仁王护国经等十五部经咒全文，每个字都标注音，也能换成拼音。自己出声念，手机听你的声音，念到哪一句就亮到哪一句；也能自动滚动、手动翻页，可配木鱼或佛乐。免费、不用注册，声音不上传。',
      heading: '在线念经：经文全文附注音，念到哪里走到哪里',
    },
    image: SITE.defaultImage,
    schema: [
      buildWebPageSchema({
        path,
        name: '在线念经',
        description,
        breadcrumbItems: [
          { name: '求财祈福拜佛网', path: '/' },
          { name: '念经', path },
        ],
        about: { '@type': 'Thing', name: '念经', description: '出声读诵佛经与经咒的日常修持方式。' },
        selectors: ['h1'],
      }),
    ],
  }
}

// 经名全称：标题里放在常用名后面（「心经全文（注音版）｜般若波罗蜜多心经」）
const NIANJING_FULL_NAME = {
  xinjing: '般若波罗蜜多心经',
  dabeizhou: '千手千眼无碍大悲心陀罗尼',
  liuzi: '唵嘛呢叭咪吽',
  wangsheng: '拔一切业障根本得生净土陀罗尼',
  'yaoshi-zhenyan': '药师琉璃光如来灌顶真言',
  shixiaozhou: '早课十小咒',
  lengyan: '大佛顶首楞严神咒',
  pumen: '妙法莲华经观世音菩萨普门品',
  amituo: '佛说阿弥陀经',
  badaren: '佛说八大人觉经',
  puxian: '大方广佛华严经普贤行愿品',
  jingang: '金刚般若波罗蜜经',
  yaoshi: '药师琉璃光如来本愿功德经',
  dizang: '地藏菩萨本愿经',
  renwang: '佛说仁王般若波罗蜜经',
}

// 分品、分段的长经：标题里说清楚这一页是整部（「地藏经全文（注音版）｜地藏菩萨本愿经 十三品」）
const NIANJING_PARTS = {
  jingang: '三十二分',
  dizang: '十三品',
  renwang: '八品',
  puxian: '长行与偈颂',
  lengyan: '五会',
}

// H1 下面第一句里的篇幅说明（只写经文里真有的）
const NIANJING_SIZE = {
  xinjing: '二百六十字，几分钟就能念完',
  dabeizhou: '八十四句',
  wangsheng: '五十九字的短咒',
  shixiaozhou: '如意宝轮王陀罗尼、消灾吉祥神咒、功德宝山神咒、准提神咒、圣无量寿决定光明王陀罗尼、药师灌顶真言、观音灵感真言、七佛灭罪真言、往生净土神咒、大吉祥天女咒，共十部',
  lengyan: '分第一会到第五会，共四百二十七句、二千六百二十字',
  pumen: '长行和「念彼观音力」偈颂都在',
  badaren: '三百多字',
  puxian: '十大愿王，长行与偈颂',
  jingang: '三十二分，从「法会因由分第一」到「应化非真分第三十二」',
  yaoshi: '五千多字',
  dizang: '十三品，从「忉利天宫神通品第一」到「嘱累人天品第十三」',
  renwang: '八品，从「序品第一」到「嘱累品第八」',
}

// 搜索量大的三部：<title> 和 meta description 开头直接放用户搜的原话
// （简体「楞严咒全文拼音版」，繁体「楞嚴咒全文注音版」），篇幅放进标题。只影响 <title>、description、og，
// H1、正文、经文都不动。繁体写简体，预渲染再整体转繁体。
const NIANJING_SEARCH_META = {
  lengyan: { size: '共二千六百二十字，', tail: '' },
  dabeizhou: { size: '', tail: ' 八十四句' },
  xinjing: { size: '', tail: ' 二百六十字' },
}

function nianjingPage(item) {
  const path = `/nianjing/${item.slug}`
  const full = NIANJING_FULL_NAME[item.slug] || item.header?.title || item.title
  const parts = NIANJING_PARTS[item.slug] ? ` ${NIANJING_PARTS[item.slug]}` : ''
  const size = NIANJING_SIZE[item.slug] ? `（${NIANJING_SIZE[item.slug]}）` : ''
  const description = `${full}全文${size}，每个字都标了拼音。打开「听我念」自己出声念，念到哪一句、页面就走到哪一句；手机竖屏卡拉OK或提词器、平板横屏左右两栏，可配木鱼或佛乐。声音只在手机上识别，不上传。`
  const hantDescription = `${full}全文${size}，每个字都标了注音，也能换成拼音或只看字。打开「听我念」自己出声念，念到哪一句、页面就走到哪一句；也能自动往下走或手动翻页，可配木鱼或佛乐。声音只在手机上识别，不上传。`
  const sm = NIANJING_SEARCH_META[item.slug]
  const metaTitle = sm
    ? `${item.title}全文拼音版｜${sm.size}${full}${parts}${sm.tail}，跟着念`
    : `${item.title}全文（带拼音）｜${full}${parts}，跟着念`
  const metaDescription = sm ? `${item.title}全文拼音版：${description}` : description
  const hantTitle = sm
    ? `${item.title}全文注音版｜${sm.size}${full}${parts}${sm.tail} 附拼音，跟着念`
    : `${item.title}全文（注音版）｜${full}${parts} 附注音、拼音，跟着念`
  const hantMetaDescription = sm ? `${item.title}全文注音版：${hantDescription}` : hantDescription
  const heading = `${item.title}全文（带拼音）`
  // 同一部经在 /jing/ 还有女声读诵、唱诵视频。分工：念经页主打「全文 + 拼音/注音 + 自己出声念」，
  // 诵经页主打「听录音、看视频跟着念」；两页各自 canonical，互相链接。
  const jingTitle = item.slug === 'puxian' ? '普贤行愿品偈颂' : item.title // 诵经页只有偈颂
  const leadLink = item.jingSlug
    ? { path: `/jing/${item.jingSlug}`, label: `想听女声读诵、看诵经视频：${jingTitle}读诵页 →` }
    : null
  return {
    path,
    nianjingSlug: item.slug,
    title: metaTitle,
    description: metaDescription,
    heading,
    summary: `${full}全文${size}，每个字都标了拼音。按「开始」自己出声念，念到哪一句就亮到哪一句；不方便出声时可以让它自动往下走，或手动翻页。`,
    leadLink,
    hantCopy: {
      title: hantTitle,
      description: hantMetaDescription,
      heading: `${item.title}全文（注音版）`,
      summary: `${full}全文${size}，每个字都标了注音，也可以改成拼音或只看字。按「开始」自己出声念，念到哪一句就亮到哪一句；不方便出声时可以让它自动往下走，或手动翻页。`,
      leadLink: leadLink && { ...leadLink, label: `想听女声读诵、看诵经影片：${jingTitle}读诵页 →` },
    },
    image: SITE.defaultImage,
    schema: [
      buildWebPageSchema({
        path,
        name: heading,
        description,
        breadcrumbItems: [
          { name: '求财祈福拜佛网', path: '/' },
          { name: '念经', path: '/nianjing' },
          { name: item.title, path },
        ],
        about: { '@type': 'Thing', name: item.title },
        selectors: ['h1'],
      }),
    ],
  }
}

function nianfoPage() {
  const path = '/nianfo'
  return {
    path,
    title: '念佛计数器在线版｜木鱼计数器网页版，电子木鱼记佛号不用下载',
    description:
      '打开网页就能用的念佛计数器，不用下载 App：念一声佛号，敲一下电子木鱼记一声。可选南无阿弥陀佛、观世音菩萨、本师释迦牟尼佛、地藏王菩萨、药师琉璃光如来，每日目标可设 108、300、1080 或 3000 声，看今日、累计、连续天数和最近十四天。木鱼声可开可关，计数只存在本机。',
    heading: '念佛计数器',
    summary:
      '打开网页就能用的念佛计数器，手机、电脑都行，不用下载 App。念一声佛号，敲一下木鱼记一声；可选佛号与每日目标，记录今日数量、累计数量与连续天数。',
    image: SITE.defaultImage,
    schema: [
      buildWebPageSchema({
        path,
        name: '念佛计数器',
        description: '在线念佛计数与电子木鱼，用于记录每日称念佛号的数量。',
        breadcrumbItems: [
          { name: '求财祈福拜佛网', path: '/' },
          { name: '念佛计数', path },
        ],
        about: {
          '@type': 'Thing',
          name: '念佛计数',
          description: '称念佛号并计数的日常修持方式，传统上以一百零八颗念珠计数。',
        },
        selectors: ['h1', '.lead', '.explain p:first-child'],
      }),
      {
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        '@id': `${absoluteUrl(path)}#app`,
        name: '念佛计数器',
        url: absoluteUrl(path),
        applicationCategory: 'LifestyleApplication',
        operatingSystem: 'Web',
        inLanguage: 'zh-CN',
        description: '在线念佛计数器与电子木鱼，记录每日念诵数量与连续天数，数据保存在本机。',
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'CNY' },
      },

    ],
  }
}

// 诵经页要用经文全文，放在 seo.jing.js，不进主包；这里只决定它们在页面列表里的位置。
// 构建脚本要全站页面时用 seo.jing.js 的 getStaticPages()。
export function assemblePages(jingPages) {
  return [
    homePage(),
    aboutPage(),
    qiucaiPage(),
    ...CAISHEN.map(caishenPage),
    guidePage({
      slug: 'overview',
      title: '使用说明 | 求财祈福拜佛网',
      heading: '使用说明与礼佛流程',
      description: '汇总礼佛祈愿、祭祖追思、供花点灯、上香回向与隐私说明，帮助用户快速了解网站主要功能与使用方式。',
    }),
    guidePage({
      slug: 'worship',
      title: '在线礼佛指南',
      heading: '在线礼佛步骤与适用祈愿指南',
      description: '说明如何在线礼佛、供花、点灯、上香和发愿回向，也整理不同佛菩萨更常见的祈愿侧重。',
    }),
    guidePage({
      slug: 'ancestors',
      title: '在线祭祖指南',
      heading: '祭祖追思、回向步骤与隐私说明',
      description: '说明如何在线祭祖、追思先人、进行回向，以及个性化照片与姓名设置的隐私边界。',
    }),
    guidePage({ slug: 'online-worship' }),
    guidePage({ slug: 'overseas-worship' }),
    guidePage({ slug: 'home-worship' }),
    guidePage({ slug: 'online-worship-benefits' }),
    guidePage({ slug: 'overseas-worship-benefits' }),
    guidePage({ slug: 'home-worship-benefits' }),
    guidePage({ slug: 'chao-xinjing' }),
    guidePage({ slug: 'laba-2027' }),
    guidePage({ slug: 'dongzhi-2026' }),
    guidePage({ slug: 'chunjie-2027' }),
    guidePage({ slug: 'qingming-2027' }),
    guidePage({ slug: 'zhongyuan-2027' }),
    ...getTopicEntries().map(topicPage),
    ...BUDDHAS.map(buddhaPage),
    ancestorsPage(),
    nianfoPage(),
    lifoPage(),
    qifuPage(),
    nianjingListPage(),
    ...NIANJING.map(nianjingPage),
    ...jingPages,
    ...ANCESTORS.map(ancestorPage),
  ]
}

// 家族祠堂：只给拿到链接的家人看，不进站点地图和导航，搜索引擎不收
export const FAMILY_PAGE = {
  path: '/jia',
  noindex: true,
  title: '家族祠堂',
  description: '和家里人一起，给先人上一炷香。',
  heading: '家族祠堂',
  summary: '正在打开…',
  schema: [],
}

export async function getSeoByPath(path) {
  const normalizedPath = !path || path === '/' ? '/' : path.replace(/\/+$/, '')
  if (normalizedPath === FAMILY_PAGE.path) return FAMILY_PAGE
  if (normalizedPath === '/jing' || normalizedPath.startsWith('/jing/')) {
    const { getJingPages } = await import('./seo.jing.js')
    return getJingPages().find((page) => page.path === normalizedPath) ?? null
  }
  if (/^\/(caishen-fangwei|ruzhai-jiri)(\/|$)/.test(normalizedPath)) {
    const { getFangweiSeo } = await import('./seo.fangwei.js')
    return getFangweiSeo(normalizedPath)
  }
  return assemblePages([]).find((page) => page.path === normalizedPath) ?? null
}
