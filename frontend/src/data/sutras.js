// 诵经板块：经文（已两源对照校订）、诵读音频与逐句时间轴。
// 经文出处 CBETA 电子佛典（CC BY-NC-SA），页面上注明；音频为本站制作，只在音频定稿后才填 audio。
import xinjing from './sutras/xinjing.js'
import dabeizhou from './sutras/dabeizhou.js'
import shixiaozhou from './sutras/shixiaozhou.js'
import lengyan from './sutras/lengyan.js'
import puxian from './sutras/puxian.js'
import jingang from './sutras/jingang.js'
import jingangSing1 from './sutras/jingang-sing1-timing.js'
import jingangSing2 from './sutras/jingang-sing2-timing.js'
import pumen from './sutras/pumen.js'
import pumenSing from './sutras/pumen-sing-timing.js'
import amituo from './sutras/amituo.js'
import zhunti from './sutras/zhunti.js'
import wangsheng from './sutras/wangsheng.js'
import dizang from './sutras/dizang.js'
import { RECITE } from './sutras-recite.js'
import { NIANJING } from './nianjing.js'

export const SUTRAS = [
  {
    ...lengyan,
    name: '大佛顶首楞严神咒',
    image: '/buddha-variants/a3-standard-20261024.webp',
    intro: '《楞严咒》全名《大佛顶首楞严神咒》，是汉传佛教早课常诵的长咒，出自《大佛顶如来密因修证了义诸菩萨万行首楞严经》。本页按寺院通行五会课诵本分段，带拼音，方便跟着念。',
    when: '早课、礼佛、为家人祈求平安时常诵。楞严咒篇幅较长，可以按五会分段跟读，也可以先从每天一会开始。',
    audio: [],
    videos: [
      { id: 'lengyan-recite', label: '女声读诵', title: '楞严咒 女声读诵（全文）。带拼音，可跟读、可默读，字幕逐字显示', src: '/jing/recite/lengyan-recite.mp4', poster: '/jing/recite/lengyan-recite-poster.jpg', uploadDate: '2026-11-10' },
    ],
    faqs: [
      { q: '楞严咒有几会？', a: '寺院通行课诵本分为五会。本页按五会分段，全文从「南无萨怛他苏伽多耶」起，依通行本读法排列。' },
      { q: '楞严咒很长，一次念不完怎么办？', a: '可以按五会分段念，先固定每天念一会，熟悉后再完整持诵；重在恭敬、专心，不必勉强赶进度。' },
      { q: '咒语需要翻译吗？', a: '咒语以传统音声持诵为主，本页保留通行课诵本的字音和拼音，跟着字幕念即可。' },
    ],
  },
  {
    ...xinjing,
    name: '般若波罗蜜多心经',
    image: '/a7-20260906.webp?v=release1',
    intro: '《心经》是般若经典的精要，全经正文二百六十字，汉传寺院早晚课都会诵念。经中观自在菩萨「照见五蕴皆空，度一切苦厄」，教人放下执着、心无挂碍。',
    when: '早晚课、心绪不宁、为家人祈福时都可以念。诵读一遍不到两分钟，结尾揭谛咒念三遍，跟着字幕慢慢念即可。',
    audio: RECITE.xinjing.audio,
    videos: [
      ...RECITE.xinjing.videos,
      { id: 'r40dv0lA__g', label: '音乐版', title: '心经 音乐版（唱诵）', src: '/jing/xinjing-music.mp4', uploadDate: '2026-10-25', poster: '/jing/xinjing-music-poster.jpg', yt: 'r40dv0lA__g' },
    ],
    faqs: [
      { q: '心经有多少字？', a: '通行的玄奘译本，正文二百六十字（不算经题）。本页经文与汉传寺院课诵本一致。' },
      { q: '「揭谛揭谛，波罗揭谛」是什么意思？', a: '这是心经结尾的咒语。按传统，咒语保留原来的读音，不作翻译，念诵时照读即可。' },
      { q: '一天念几遍比较好？', a: '没有固定要求。每天早晚各念一遍是常见做法；心里不安时多念几遍也好，重在专心。' },
    ],
  },
  {
    ...dabeizhou,
    name: '千手千眼无碍大悲心陀罗尼',
    image: '/buddha-variants/a7-white-standing-20261024.webp',
    intro: '大悲咒出自《千手千眼观世音菩萨广大圆满无碍大悲心陀罗尼经》，唐代伽梵达摩译。汉传寺院早课必诵，通行的课诵本分为八十四句。',
    when: '早课、为家人祈求平安、身体不适或遇到困难时常念。女声读诵一遍约两分半钟，可以跟读，也可以默读。',
    audio: RECITE.dabeizhou.audio,
    videos: [
      { id: 'dabeizhou-sing-film', label: '唱诵 · 故事片', title: '大悲咒 唱诵《千手》：一双手救不了大水，一千双手可以。字幕逐字变色，可跟唱。画面和唱诵由 AI 制作', src: '/jing/recite/dabeizhou-sing-film.mp4', poster: '/jing/recite/dabeizhou-sing-film-poster.jpg', yt: 'TJx-5EvxHfQ', ytFrom: '2026-11-05' },
      ...RECITE.dabeizhou.videos,
    ],
    faqs: [
      { q: '大悲咒有多少句、多少字？', a: '通行的课诵本为八十四句、四百一十五字。经中原本分为八十二句，后来的课诵本按念诵时的停顿，把结尾一句拆开，成为八十四句。' },
      { q: '「唵」字怎么念？', a: '各地课诵本的注音不完全相同，常见注作 ōng。本站的诵读按通行的念法，跟着念即可，不必为个别字的读音担心。' },
      { q: '不懂意思也可以念吗？', a: '可以。咒语传统上保留原音、不作翻译，诚心持念就好。' },
    ],
  },
  {
    ...shixiaozhou,
    name: '十小咒',
    image: '/buddha-variants/a7-white-standing-20261024.webp',
    intro: '十小咒是汉传寺院早课常诵的十部陀罗尼，依次为如意宝轮王陀罗尼、消灾吉祥神咒、功德宝山神咒、准提神咒、圣无量寿决定光明王陀罗尼、药师灌顶真言、观音灵感真言、七佛灭罪真言、往生净土神咒和大吉祥天女咒。',
    when: '早课、礼佛、祈求消灾增福时常诵。十个咒各念一遍，跟着每段咒名和拼音念即可。',
    audio: [],
    videos: [
      { id: 'shixiaozhou-recite', label: '女声读诵', title: '十小咒 女声读诵（十咒全文）。带拼音，可跟读、可默读，字幕逐字显示', src: '/jing/recite/shixiaozhou-recite.mp4', poster: '/jing/recite/shixiaozhou-recite-poster.jpg', uploadDate: '2026-11-10' },
    ],
    faqs: [
      { q: '十小咒是哪十个咒？', a: '本页按汉传寺院早课通行次序，收录如意宝轮王陀罗尼、消灾吉祥神咒、功德宝山神咒、准提神咒、圣无量寿决定光明王陀罗尼、药师灌顶真言、观音灵感真言、七佛灭罪真言、往生净土神咒和大吉祥天女咒。' },
      { q: '十小咒每天要念几遍？', a: '按寺院早课通行做法，十个咒各念一遍；具体功课可依自己的时间和师承安排。' },
      { q: '咒名为什么也放在经文里？', a: '咒名前后分段有助于跟上早课次序，也方便查找每一部咒；正式持诵时按自己熟悉的课诵本念即可。' },
    ],
  },
  {
    ...zhunti,
    name: '七俱胝佛母准提陀罗尼',
    singOnly: true, // 只有唱诵，没有女声读诵
    image: '/jing/zhunti-foumu-20261215.webp',
    intro: '准提咒是准提佛母的真言，出自唐代地婆诃罗译《佛说七俱胝佛母心大准提陀罗尼经》，也是早课十小咒里的第四咒。真言本体二十六个字，念一遍十几秒。辽代五台山金河寺的法师编过一部《显密圆通成佛心要集》，里面写念这个咒「不问在家出家、饮酒食肉、有妻子」，只要诚心持诵就可以。',
    when: '每天固定念一百零八遍是常见的做法，照本页唱诵的速度大约二十九分钟。时间不够，先念七遍、二十一遍也可以。经里写到常念的人家中没有灾横病苦，也写到出门赶路、跟人打官司时念它。',
    audio: [],
    videos: [
      { id: 'zhunti-sing', label: '唱诵 12 遍', title: '准提咒 唱诵十二遍，约三分钟。大字幕带拼音，右上角记着念到第几遍，可跟唱，YouTube 上另有完整 108 遍。唱诵和画面由 AI 制作', src: '/jing/recite/zhunti-sing.mp4', poster: '/jing/recite/zhunti-sing-poster.jpg', uploadDate: '2026-12-15', yt: 'fhqFXJNrtIg', ytFrom: '2026-12-17' },
    ],
    faqs: [
      { q: '准提咒怎么念？', a: '南无飒哆喃，三藐三菩陀，俱胝喃，怛侄他，唵，折隶主隶，准提娑婆诃。上面的经文可以打开拼音，跟着视频一句一句念。' },
      { q: '「唵」念 ōng 还是 ān？「怛侄他」的「他」念 tuō 还是 tā？', a: '两种念法都有课诵本在用。这一页的唱诵和拼音用 ōng、tuō；本站「十小咒」页照净律寺课诵本标 ān、tā。家里长辈或寺院教过哪一种，照着那一种念就好。' },
      { q: '吃肉、喝酒的人能念吗？', a: '《显密圆通成佛心要集》里写，持准提咒不论在家出家、饮酒食肉、有没有妻子儿女。书里接着也说，能持斋守戒来念更好。' },
      { q: '前面要不要加「稽首皈依苏悉帝」那四句？', a: '寺院早课念十小咒时会先念这四句偈，再接真言。自己每天持咒计数，多半只念后面的真言。完整的四句在本站「十小咒」页可以看到。' },
    ],
  },
  {
    ...puxian,
    // 数据文件里是全文（长行+偈颂+流通分，给念经页用）；/jing/ 这页只放偈颂和对应录音，按原样
    title: '普贤行愿品偈颂',
    fullTitle: '大方广佛华严经入不思议解脱境界普贤行愿品偈颂',
    charCount: 1736,
    lines: puxian.lines.filter((l) => l.part === '偈颂'),
    name: '普贤菩萨行愿品偈颂',
    image: '/buddha-variants/a6-six-tusk-20261024.webp',
    intro: '《普贤行愿品》出自《大方广佛华严经》第四十卷，唐代般若三藏译。偈颂共六十二偈、二百四十八句，从「所有十方世界中」念到「速往无量光佛刹」，把普贤菩萨十大愿王——礼敬诸佛、称赞如来、广修供养、忏悔业障、随喜功德、请转法轮、请佛住世、常随佛学、恒顺众生、普皆回向——一一发起，最后回向往生极乐。',
    when: '发愿、回向、为家人祈福时常念，汉传寺院晚课、佛七圆满也常诵。女声读诵一遍约八分钟，可以跟读，也可以默读；唱诵全文约十二分钟，跟着唱更容易记住。',
    audio: RECITE.puxian.audio,
    videos: [
      ...RECITE.puxian.videos,
      { id: 'puxian-sing', label: '唱诵全文', title: '普贤行愿品偈颂 唱诵全文（六十二偈）', src: '/jing/puxian-sing-full.mp4', poster: '/jing/puxian-sing-full-poster.jpg', yt: 'ZTdaR6ivGs0', ytFrom: '2026-11-05' },
    ],
    shorts: [
      { title: '我昔所造诸恶业，皆由无始贪恚痴', src: '/jing/shorts/puxian-02.mp4', poster: '/jing/shorts/puxian-02.jpg', yt: 'zfbAi1iKlAI', ytFrom: '2026-10-31' },
      { title: '临命终时，最想听到的四句话', src: '/jing/shorts/puxian-03.mp4', poster: '/jing/shorts/puxian-03.jpg', yt: 'Ib9pZJX3ci8', ytFrom: '2026-11-03' },
      { title: '虚空有尽，我愿无穷', src: '/jing/shorts/puxian-04.mp4', poster: '/jing/shorts/puxian-04.jpg', yt: 'Sy9qwW_PpAQ', ytFrom: '2026-10-31' },
      { title: '诵此普贤大愿王，一念速疾皆销灭', src: '/jing/shorts/puxian-05.mp4', poster: '/jing/shorts/puxian-05.jpg', yt: '8Frs5sIeU28', ytFrom: '2026-10-30' },
      { title: '普贤十大愿，最后的回向', src: '/jing/shorts/puxian-06.mp4', poster: '/jing/shorts/puxian-06.jpg', yt: 'h4PM32EpuEA', ytFrom: '2026-11-01' },
      { title: '普贤行愿品 唱诵版', src: '/jing/shorts/puxian-07.mp4', poster: '/jing/shorts/puxian-07.jpg', yt: 'N1ed3Syy1vY', ytFrom: '2026-11-02' },
      { title: '请佛住世，回向众生', src: '/jing/shorts/puxian-08.mp4', poster: '/jing/shorts/puxian-08.jpg', yt: 'KbjpwvziDuo', ytFrom: '2026-11-02' },
      { title: '恒顺众生，一切行愿同修学', src: '/jing/shorts/puxian-09.mp4', poster: '/jing/shorts/puxian-09.jpg', yt: 'zaMGdor59MU', ytFrom: '2026-10-30' },
      { title: '一念见尽三世', src: '/jing/shorts/puxian-10.mp4', poster: '/jing/shorts/puxian-10.jpg', yt: '8jp3pLwYMYg', ytFrom: '2026-11-01' },
      { title: '愿面见阿弥陀', src: '/jing/shorts/puxian-11.mp4', poster: '/jing/shorts/puxian-11.jpg', yt: 'pLqfG58VVjI', ytFrom: '2026-11-01' },
      { title: '虚空有尽愿无穷', src: '/jing/shorts/puxian-12.mp4', poster: '/jing/shorts/puxian-12.jpg', yt: 'PBs58nVPaMQ', ytFrom: '2026-11-02' },
      { title: '普贤胜福皆回向', src: '/jing/shorts/puxian-13.mp4', poster: '/jing/shorts/puxian-13.jpg', yt: 'JCOSKiMihTE', ytFrom: '2026-11-03' },
    ],
    faqs: [
      { q: '普贤行愿品偈颂有多少句？', a: '通行本共六十二偈，每偈四句，合计二百四十八句、一千七百三十六字。本页经文按 CBETA 与汉传课诵本两源对照校订。' },
      { q: '普贤十大愿王是哪十个？', a: '一礼敬诸佛，二称赞如来，三广修供养，四忏悔业障，五随喜功德，六请转法轮，七请佛住世，八常随佛学，九恒顺众生，十普皆回向。' },
      { q: '偈颂里「一一」怎么念？', a: '「一一」就是「每一个」的意思，连着念 yī yī，中间不要停顿。' },
    ],
  },
  {
    ...pumen,
    name: '妙法莲华经观世音菩萨普门品',
    image: '/buddha-variants/a7-water-moon-20261024.webp',
    intro: '《普门品》是《妙法莲华经》第二十五品，后秦鸠摩罗什译。无尽意菩萨问佛：观世音菩萨以什么因缘名观世音？佛说众生受诸苦恼，一心称名，菩萨即时观其音声，皆得解脱。经中讲观音菩萨救七难、离三毒、应二求，以三十三应化身随类说法；后半偈颂「念彼观音力」一句一句回应前文，是汉传佛教流传最广的观音经典。',
    when: '为家人祈求平安、出行、生病、遇到难事时常诵，许多寺院在观音诞和早晚课也念。唱诵全品约二十一分钟：前半长行约十五分钟，后半偈颂约六分钟，时间不够时只唱偈颂也好。女声读诵全品约十分钟，可以跟读，也可以默读。',
    audio: [
      ...RECITE.pumen.audio,
      { key: 'sing', label: '唱诵全品', src: '/jing/pumen-sing.mp3', timing: pumenSing },
    ],
    videos: [
      ...RECITE.pumen.videos,
      { id: 'pumen-sing-1', label: '唱诵 · 长行', title: '普门品 唱诵（长行：无尽意菩萨问佛 至 献璎珞）', src: '/jing/pumen-sing-1.mp4', poster: '/jing/pumen-sing-1-poster.jpg', yt: '2Aap6xmad8A', ytFrom: '2026-11-02' },
      { id: 'pumen-sing-2', label: '唱诵 · 偈颂', title: '普门品偈颂 唱诵全偈（世尊妙相具 至 是故应顶礼）', src: '/jing/pumen-sing-2.mp4', poster: '/jing/pumen-sing-2-poster.jpg', yt: 'Yhs_rlf-oT0', ytFrom: '2026-11-02' },
    ],
    shorts: [
      { title: '一心称名，皆得解脱', src: '/jing/shorts/pumen-01.mp4', poster: '/jing/shorts/pumen-01.jpg', yt: 'jT0MXN5vaiw', ytFrom: '2026-11-02' },
      { title: '念彼观音力，火坑变成池', src: '/jing/shorts/pumen-02.mp4', poster: '/jing/shorts/pumen-02.jpg', yt: 'kPF0XAJ3AFA', ytFrom: '2026-11-02' },
      { title: '观音妙智力，能救世间苦', src: '/jing/shorts/pumen-03.mp4', poster: '/jing/shorts/pumen-03.jpg', yt: 'hfza_QFhoPA', ytFrom: '2026-11-02' },
    ],
    faqs: [
      { q: '普门品有多少字？', a: '本页经文按鸠摩罗什译本，与 CBETA 及汉传寺院课诵本两源对照校订，共二千零六十二字（不算标点），其中偈颂从「世尊妙相具」到「是故应顶礼」。' },
      { q: '只念偈颂可以吗？', a: '可以。偈颂把前面长行的内容用韵文重说一遍，很多人日常只念偈颂；时间充裕时念全品更完整。' },
      { q: '唱诵视频里个别字和字幕不一样？', a: '唱诵音乐由 AI 辅助制作，个别字唱音不准，请以字幕和本页经文为准。' },
    ],
  },
  {
    ...jingang,
    name: '金刚般若波罗蜜经',
    image: '/buddha-variants/a1-gilt-20261024.webp',
    intro: '《金刚经》全名《金刚般若波罗蜜经》，姚秦鸠摩罗什译，全经三十二分、五千余字。经中须菩提向佛请问「云何应住，云何降伏其心」，佛以「凡所有相，皆是虚妄」「应无所住而生其心」作答，是汉传佛教流传最广的般若经典。',
    when: '早晚课、为家人祈福、为先人回向时都常诵。全经诵一遍约四十分钟；本站唱诵版分五集：第一集唱第一至第八分，第二集唱第九至第十三分，后面几集陆续上线。女声读诵全本约二十七分钟，分五集，可以跟读，也可以默读。',
    audio: [
      ...RECITE.jingang.audio,
      { key: 'sing1', label: '唱诵第一集', src: '/jing/jingang-sing-1.mp3', timing: jingangSing1 },
      { key: 'sing2', label: '唱诵第二集', src: '/jing/jingang-sing-2.mp3', timing: jingangSing2 },
    ],
    videos: [
      ...RECITE.jingang.videos,
      { id: 'jingang-sing-1', label: '唱诵第一集', title: '金刚经 唱诵第一集（法会因由分第一 至 依法出生分第八）', src: '/jing/jingang-sing-1.mp4', uploadDate: '2026-10-27', poster: '/jing/jingang-sing-1-poster.jpg', yt: '-RoyKDYHljI' },
      { id: 'jingang-sing-2', label: '唱诵第二集', title: '金刚经 唱诵第二集（一相无相分第九 至 如法受持分第十三）', src: '/jing/jingang-sing-2.mp4', uploadDate: '2026-10-28', poster: '/jing/jingang-sing-2-poster.jpg', yt: 'NeMD77R7HRQ' },
    ],
    faqs: [
      { q: '金刚经有多少字、分几分？', a: '通行的鸠摩罗什译本共三十二分，本页经文五千一百六十七字（不算标点），按 CBETA 与汉传通行流通本两源对照校订。' },
      { q: '「三十二分」是谁分的？', a: '相传是南朝梁昭明太子所分，每分各有一个小标题，例如「法会因由分第一」，方便念诵和查找。' },
      { q: '「阿耨多罗三藐三菩提」怎么念？', a: '通行念法是 ā nòu duō luó sān miǎo sān pú tí，意思是「无上正等正觉」。「耨」念 nòu，「藐」念 miǎo。' },
      { q: '唱诵视频里个别字和字幕不一样？', a: '唱诵音乐由 AI 辅助制作，个别字唱音不准，请以字幕和本页经文为准。' },
    ],
  },
  {
    ...amituo,
    name: '佛说阿弥陀经',
    image: '/buddha-variants/a2-mituo-20261024.webp',
    intro: '《佛说阿弥陀经》，后秦鸠摩罗什译，是净土宗最常诵的经典之一。佛陀对舍利弗讲述西方极乐世界的依正庄严，劝人一心执持阿弥陀佛名号，发愿往生。',
    when: '晚课、念佛共修、为家人回向时常诵。女声读诵一遍约九分钟，可以跟读，也可以默读。',
    audio: RECITE.amituo.audio,
    videos: [
      { id: 'amituo-sing-film', label: '唱诵 · 故事片', title: '阿弥陀经 唱诵《净土变》：老画工用一辈子画极乐世界，只为去那里找她。字幕逐字变色，可跟唱。画面和唱诵由 AI 制作', src: '/jing/recite/amituo-sing-film.mp4', poster: '/jing/recite/amituo-sing-film-poster.jpg', yt: 'Q75SCMWTMYw', ytFrom: '2026-11-06' },
      ...RECITE.amituo.videos,
    ],
    shorts: [
      { title: '七宝池八功德水，莲花大如车轮', src: '/jing/shorts/amituo-1.mp4', poster: '/jing/shorts/amituo-1.jpg', yt: 'r-uElKO2dAY', ytFrom: '2026-11-06' },
      { title: '为什么叫阿弥陀？光明无量，寿命无量', src: '/jing/shorts/amituo-2.mp4', poster: '/jing/shorts/amituo-2.jpg', yt: '5m5F6fn48b0', ytFrom: '2026-11-06' },
      { title: '执持名号，一心不乱，临终佛现在其前', src: '/jing/shorts/amituo-3.mp4', poster: '/jing/shorts/amituo-3.jpg', yt: 'n5v-kioDgis', ytFrom: '2026-11-06' },
    ],
    faqs: [
      { q: '阿弥陀经有多少字？', a: `本页经文按鸠摩罗什译本，与 CBETA 及汉传课诵本两源对照校订，共 ${amituo.charCount} 字（不算标点）。` },
      { q: '跟读和默读有什么不同？', a: '跟读是跟着声音念出声，适合刚开始学、想把字音念熟；默读是不出声，眼看字幕、心里念，不方便出声时也能做。两种都可以，按自己的情况选。' },
    ],
  },
  {
    ...wangsheng,
    name: '往生咒',
    image: '/buddha-variants/a2-mituo-20261024.webp',
    intro: '《往生咒》全名《拔一切业障根本得生净土陀罗尼》，是汉传净土法门常诵的陀罗尼。经文短而完整，适合日常念佛、晚课和回向时持诵。',
    when: '晚课、念佛共修、为家人和先人回向时常诵。固定晚课会连续念三遍；本页视频每次读一遍，跟着同一条视频重复即可。',
    audio: [],
    videos: [
      { id: 'wangsheng-recite', label: '女声读诵', title: '往生咒 女声读诵（全文）。带拼音，可跟读、可默读，字幕逐字显示', src: '/jing/recite/wangsheng-recite.mp4', poster: '/jing/recite/wangsheng-recite-poster.jpg', uploadDate: '2026-11-10' },
    ],
    faqs: [
      { q: '往生咒一遍有多少句？', a: '本页按通行课诵本分为十四句，保留传统咒语音声并配有拼音。' },
      { q: '往生咒晚课念几遍？', a: '本次固定晚课安排连续念三遍；视频本身只读一遍，播放结束后再重复两遍即可。' },
      { q: '不懂咒语意思也可以念吗？', a: '可以。陀罗尼传统上以音声持诵为主，跟着通行课诵本和拼音恭敬念诵即可。' },
    ],
  },
  {
    ...dizang,
    // 数据文件里还有卷首/卷尾仪文和卷末赞（带 part，给念经页用）；/jing/ 这页只放正文和对应录音
    lines: dizang.lines.filter((l) => !l.part),
    name: '地藏菩萨本愿经',
    image: '/buddha-variants/a8-five-crown-20261024.webp',
    intro: '《地藏菩萨本愿经》，唐代实叉难陀译，全经十三品。佛在忉利天为母说法，讲地藏菩萨的大愿、众生业缘与孝亲度亡的法门，汉传佛教常在超度、祭祖、回向先人时诵读。',
    when: '为过世的亲人回向、祭祖、农历七月和地藏菩萨圣诞前后常诵。女声读诵全经约八十四分钟，本页按品分开，一次念一品也可以；可以跟读，也可以默读。',
    audio: RECITE.dizang.audio,
    videos: [
      { id: 'dizang-01-sing-film', label: '唱诵 · 第一品故事片', title: '地藏经第一品 唱诵《寻母》：她卖掉整个家，只为知道母亲去了哪里。字幕逐字变色，可跟唱。画面和唱诵由 AI 制作', src: '/jing/recite/dizang-01-sing-film.mp4', poster: '/jing/recite/dizang-01-sing-film-poster.jpg', yt: 'KcxmEo46pO4', ytFrom: '2026-11-07' },
      { id: 'dizang-02-sing-film', label: '唱诵 · 第二品', title: '地藏经第二品 唱诵《分身集会》：千百亿个地藏菩萨同时来到忉利天宫，一毛一沙的善，他都来度。字幕逐字变色，可跟唱。画面和唱诵由 AI 制作', src: '/jing/recite/dizang-02-sing-film.mp4', poster: '/jing/recite/dizang-02-sing-film-poster.jpg', yt: 'DiEVlL1KsqM', ytFrom: '2026-11-09' },
      { id: 'dizang-03-sing-film', label: '唱诵 · 第三品', title: '地藏经第三品 唱诵《观众生业缘》：佛的母亲问造了恶业的人去哪里，地藏菩萨讲无间地狱为什么叫无间。字幕逐字变色，可跟唱。画面和唱诵由 AI 制作', src: '/jing/recite/dizang-03-sing-film.mp4', poster: '/jing/recite/dizang-03-sing-film-poster.jpg', yt: 'SIoHeEWbfiE', ytFrom: '2026-11-11' },
      { id: 'dizang-04-sing-film', label: '唱诵 · 第四品故事片', title: '地藏经第四品 唱诵《光目》：母亲生前爱吃鱼鳖，死后堕入恶道，女儿为救母亲发下「地狱不空，誓不成佛」的大愿。字幕逐字变色，可跟唱。画面和唱诵由 AI 制作', src: '/jing/recite/dizang-04-sing-film.mp4', poster: '/jing/recite/dizang-04-sing-film-poster.jpg', yt: 'npkw2JVcAHI', ytFrom: '2026-11-13' },
      { id: 'dizang-05-sing-film', label: '唱诵 · 第五品', title: '地藏经第五品 唱诵《地狱名号》：普贤菩萨请地藏菩萨说出地狱的名字——莫轻小恶，以为无罪，死后有报，纤毫受之。字幕逐字变色，可跟唱。画面和唱诵由 AI 制作', src: '/jing/recite/dizang-05-sing-film.mp4', poster: '/jing/recite/dizang-05-sing-film-poster.jpg', yt: 'Z9BkspObqdU', ytFrom: '2026-11-15' },
      { id: 'dizang-06-sing-film', label: '唱诵 · 第六品', title: '地藏经第六品 唱诵《如来赞叹》：佛陀当众称扬赞叹地藏菩萨，一件一件说供养、读经、为家人回向的利益。字幕逐字变色，可跟唱。画面和唱诵由 AI 制作', src: '/jing/recite/dizang-06-sing-film.mp4', poster: '/jing/recite/dizang-06-sing-film-poster.jpg', yt: 'ocweRD9n45k', ytFrom: '2026-11-17' },
      { id: 'dizang-07-sing-film', label: '唱诵 · 第七品', title: '地藏经第七品 唱诵《利益存亡》：临终和身后，家人能为亡者做什么——七分功德，亡者得一。字幕逐字变色，可跟唱。画面和唱诵由 AI 制作', src: '/jing/recite/dizang-07-sing-film.mp4', poster: '/jing/recite/dizang-07-sing-film-poster.jpg', yt: '9kbeFWY0FFI', ytFrom: '2026-11-20' },
      { id: 'dizang-08-sing-film', label: '唱诵 · 第八品', title: '地藏经第八品 唱诵《阎罗王众赞叹》：临终时来接他的「亲人」，可能不是亲人——家里点香读经，鬼王也来守护；临终时眷属该为他念佛名号。字幕逐字变色，可跟唱。画面和唱诵由 AI 制作', src: '/jing/recite/dizang-08-sing-film.mp4', poster: '/jing/recite/dizang-08-sing-film-poster.jpg', yt: 'zVUluhzQ19k', ytFrom: '2026-11-26' },
      { id: 'dizang-09-sing-film', label: '唱诵 · 第九品', title: '地藏经第九品 唱诵《称佛名号》：每天念一句佛，日子会慢慢变亮——女儿陪母亲上山走走，一殿一殿看过去，一尊一尊佛名念下来；经里说听到、恭敬、念诵佛名都有大利益，家人临终时为他高声念一尊佛名，也能帮他。字幕逐字变色，可跟唱。画面和唱诵由 AI 制作', src: '/jing/recite/dizang-09-sing-film.mp4', poster: '/jing/recite/dizang-09-sing-film-poster.jpg', yt: 'AZAkb6NFU4M', ytFrom: '2026-12-01' },
      { id: 'dizang-10-sing-film', label: '唱诵 · 第十品', title: '地藏经第十品 唱诵《校量布施》：钱不多，也想帮人一把——小镇面馆的老板娘多加的一个蛋，一份好意一个人传一个人；经里说布施轻重不在钱多少，在亲手、软言、慈心和回向。字幕逐字变色，可跟唱。画面和唱诵由 AI 制作', src: '/jing/recite/dizang-10-sing-film.mp4', poster: '/jing/recite/dizang-10-sing-film-poster.jpg', yt: '22Sue8VRGnw', ytFrom: '2026-12-04' },
      { id: 'dizang-11-sing-film', label: '唱诵 · 第十一品', title: '地藏经第十一品 唱诵《地神护法》：新家最亮的角落，留给这一尊——一对年轻夫妻在阳光满屋的新家安一个小佛龛；经里说家中供养地藏菩萨像、读诵这部经，坚牢地神日夜守护，得十种利益。字幕逐字变色，可跟唱。画面和唱诵由 AI 制作', src: '/jing/recite/dizang-11-sing-film.mp4', poster: '/jing/recite/dizang-11-sing-film-poster.jpg', yt: 'SC0lof3WtfM', ytFrom: '2026-12-05' },
      { id: 'dizang-12-sing-film', label: '唱诵 · 第十二品', title: '地藏经第十二品 唱诵《见闻利益》：背经总是记不住，经里教了一个办法——一对姐弟，姐姐教书想背经总记不住，供一盏净水虔心礼拜后豁然开朗；弟弟跑船出海一路平安；两人在寺院为早逝的父母供一尊地藏像。经里说见地藏像、闻地藏名，所愿所求悉皆成就。字幕逐字变色，可跟唱。画面和唱诵由 AI 制作', src: '/jing/recite/dizang-12-sing-film.mp4', poster: '/jing/recite/dizang-12-sing-film-poster.jpg', yt: '04pSd2d7Zn8', ytFrom: '2026-12-08' },
      { id: 'dizang-13-sing-film', label: '唱诵 · 第十三品', title: '地藏经第十三品 唱诵《嘱累人天》：见地藏像、念地藏名，经里列了二十八种好处——山脚下的灯笼铺，老师傅把手艺交给徒弟，就像佛把众生托付给地藏菩萨；一盏一盏灯送到镇上每一户，元宵夜整座小镇亮成灯海。全经最后一品。字幕逐字变色，可跟唱。画面和唱诵由 AI 制作', src: '/jing/recite/dizang-13-sing-film.mp4', poster: '/jing/recite/dizang-13-sing-film-poster.jpg', yt: 'DayhU2TK7Vg', ytFrom: '2026-12-09' },
      ...RECITE.dizang.videos,
    ],
    shorts: [
      { title: '母亲不信佛，死后堕地狱，她卖掉了整个家', src: '/jing/shorts/dizang01-1.mp4', poster: '/jing/shorts/dizang01-1.jpg', yt: '86PcA1WMC3s', ytFrom: '2026-11-07' },
      { title: '她哭到站不起来，空中有声音回答她', src: '/jing/shorts/dizang01-2.mp4', poster: '/jing/shorts/dizang01-2.jpg', yt: 'G-Bgpnl-oZM', ytFrom: '2026-11-07' },
      { title: '母亲三天前已经升天，这个女儿就是地藏菩萨', src: '/jing/shorts/dizang01-3.mp4', poster: '/jing/shorts/dizang01-3.jpg', yt: '3kak-8T2BRY', ytFrom: '2026-11-07' },
      { title: '有人一听就信，有人劝不动，佛说：我分身千百亿去度', src: '/jing/shorts/dizang02-1.mp4', poster: '/jing/shorts/dizang02-1.jpg', yt: 'n3Ddn3sCfs4', ytFrom: '2026-11-09' },
      { title: '国王、官员、出家人、居士，菩萨可能就在你身边', src: '/jing/shorts/dizang02-2.mp4', poster: '/jing/shorts/dizang02-2.jpg', yt: 'f8Xk3ruOQGw', ytFrom: '2026-11-09' },
      { title: '一根毛、一粒沙那么小的善，地藏菩萨都会来度你', src: '/jing/shorts/dizang02-3.mp4', poster: '/jing/shorts/dizang02-3.jpg', yt: 'fkTlKPc-hjY', ytFrom: '2026-11-09' },
      { title: '不孝父母、偷寺里一粒米，地藏菩萨说都堕无间', src: '/jing/shorts/dizang03-1.mp4', poster: '/jing/shorts/dizang03-1.jpg', yt: '1PChILtLFs4', ytFrom: '2026-11-11' },
      { title: '无间地狱到底什么样？一人受罪，自见满床', src: '/jing/shorts/dizang03-2.mp4', poster: '/jing/shorts/dizang03-2.jpg', yt: 'YsS2nK7xmak', ytFrom: '2026-11-11' },
      { title: '为什么叫无间地狱？地藏菩萨说了五个原因', src: '/jing/shorts/dizang03-3.mp4', poster: '/jing/shorts/dizang03-3.jpg', yt: '-TQFy-9P0Os', ytFrom: '2026-11-11' },
      { title: '母亲爱吃鱼鳖，死后受大苦；女儿卖掉玉镯为她画佛', src: '/jing/shorts/dizang04-1.mp4', poster: '/jing/shorts/dizang04-1.jpg', yt: 'YiA_q0K4ISk', ytFrom: '2026-11-18' },
      { title: '母亲转生到婢女家，开口第一句话让她痛哭', src: '/jing/shorts/dizang04-2.mp4', poster: '/jing/shorts/dizang04-2.jpg', yt: 'D4RopiJGRn0', ytFrom: '2026-11-18' },
      { title: '地狱不空，誓不成佛——这个愿最早是她发的', src: '/jing/shorts/dizang04-3.mp4', poster: '/jing/shorts/dizang04-3.jpg', yt: 'ILusQqWimZY', ytFrom: '2026-11-19' },
      { title: '做了坏事的人，死后到底去哪里', src: '/jing/shorts/dizang05-1.mp4', poster: '/jing/shorts/dizang05-1.jpg', yt: 'HF9JGxah3a0', ytFrom: '2026-11-24' },
      { title: '随手做的小坏事，死后一笔一笔算', src: '/jing/shorts/dizang05-2.mp4', poster: '/jing/shorts/dizang05-2.jpg', yt: 'KiHQGdMWe8k', ytFrom: '2026-11-26' },
      { title: '拔舌头拿来耕田，地藏经里真的这样写', src: '/jing/shorts/dizang05-3.mp4', poster: '/jing/shorts/dizang05-3.jpg', yt: 'ZPds5tUjWsw', ytFrom: '2026-11-20' },
      { title: '菩萨像前歌咏赞叹，百千鬼神日夜卫护', src: '/jing/shorts/dizang06-1.mp4', poster: '/jing/shorts/dizang06-1.jpg', yt: 'LweYLiaOhFc', ytFrom: '2026-11-17' },
      { title: '身不由己的人，佛教他这样忏悔', src: '/jing/shorts/dizang06-2.mp4', poster: '/jing/shorts/dizang06-2.jpg', yt: '1cmmUN6dbkw', ytFrom: '2026-11-18' },
      { title: '孩子出生七日之内，地藏经教家人做的事', src: '/jing/shorts/dizang06-3.mp4', poster: '/jing/shorts/dizang06-3.jpg', yt: 'BTagG29L5Hs', ytFrom: '2026-11-18' },
      { title: '家里老人临终那天，这种拜法反而害他', src: '/jing/shorts/dizang07-1.mp4', poster: '/jing/shorts/dizang07-1.jpg', yt: 'YAZApeVtq5I', ytFrom: '2026-11-20' },
      { title: '亲人为亡者做功德，亡者只得七分之一', src: '/jing/shorts/dizang07-2.mp4', poster: '/jing/shorts/dizang07-2.jpg', yt: 'p35emN-rmbg', ytFrom: '2026-11-21' },
      { title: '给亡人办斋饭，这一口千万别先吃', src: '/jing/shorts/dizang07-3.mp4', poster: '/jing/shorts/dizang07-3.jpg', yt: 'pu8YcNr5Vkg', ytFrom: '2026-11-22' },
      { title: '家里每天点一炷香，经里说谁会来守门', src: '/jing/shorts/dizang08-1.mp4', poster: '/jing/shorts/dizang08-1.jpg', yt: 'nVbTCpEjaT8', ytFrom: '2026-11-27' },
      { title: '家里刚添了孩子，这顿酒先别摆', src: '/jing/shorts/dizang08-2.mp4', poster: '/jing/shorts/dizang08-2.jpg', yt: '6F2T355gUrA', ytFrom: '2026-11-28' },
      { title: '临终来接他的亲人，可能不是亲人', src: '/jing/shorts/dizang08-3.mp4', poster: '/jing/shorts/dizang08-3.jpg', yt: 'uxyklOv3YFI', ytFrom: '2026-11-29' },
      { title: '陪家人念一声佛，他心里就不慌了', src: '/jing/shorts/dizang09-1.mp4', poster: '/jing/shorts/dizang09-1.jpg' },
      { title: '听见一声佛号，这一天都亮了', src: '/jing/shorts/dizang09-2.mp4', poster: '/jing/shorts/dizang09-2.jpg' },
      { title: '念一句就够了，这么多佛都在听', src: '/jing/shorts/dizang09-3.mp4', poster: '/jing/shorts/dizang09-3.jpg' },
      { title: '照顾生病的家人，也是在种大福', src: '/jing/shorts/dizang10-1.mp4', poster: '/jing/shorts/dizang10-1.jpg', yt: 'GAJt4sXHgvk', ytFrom: '2026-12-05' },
      { title: '帮人时笑一笑，再说一句暖心话', src: '/jing/shorts/dizang10-2.mp4', poster: '/jing/shorts/dizang10-2.jpg', yt: 'wChB6zypy54', ytFrom: '2026-12-06' },
      { title: '一点点小善事，分给大家福更大', src: '/jing/shorts/dizang10-3.mp4', poster: '/jing/shorts/dizang10-3.jpg', yt: 'oCbjxo3RQrQ', ytFrom: '2026-12-07' },
      { title: '家里供一尊佛像，经里说有十样好', src: '/jing/shorts/dizang11-1.mp4', poster: '/jing/shorts/dizang11-1.jpg', yt: 'RvQXZe0RVpc', ytFrom: '2026-12-06' },
      { title: '新家最亮的角落，经里说留给这一尊', src: '/jing/shorts/dizang11-2.mp4', poster: '/jing/shorts/dizang11-2.jpg', yt: 'EluBdqEQBJI', ytFrom: '2026-12-07' },
      { title: '家里放一本经，日夜有人守护', src: '/jing/shorts/dizang11-3.mp4', poster: '/jing/shorts/dizang11-3.jpg', yt: 'Io2oOy-yex8', ytFrom: '2026-12-08' },
      { title: '日子总是不顺，经里教了一个办法', src: '/jing/shorts/dizang12-1.mp4', poster: '/jing/shorts/dizang12-1.jpg', yt: 'EN2XnOkn5ug', ytFrom: '2026-12-09' },
      { title: '出远门之前，先念这一句', src: '/jing/shorts/dizang12-2.mp4', poster: '/jing/shorts/dizang12-2.jpg', yt: 'kI8U0RxJWHs', ytFrom: '2026-12-10' },
      { title: '心里有个愿，经里说这样求', src: '/jing/shorts/dizang12-3.mp4', poster: '/jing/shorts/dizang12-3.jpg', yt: '_tF-zBDLuoM', ytFrom: '2026-12-11' },
      { title: '佛摸着他的头，连说四个不可思议', src: '/jing/shorts/dizang13-1.mp4', poster: '/jing/shorts/dizang13-1.jpg', yt: 'LazcikWBu1I', ytFrom: '2026-12-10' },
      { title: '一毛一尘的小善，佛也交代要护着', src: '/jing/shorts/dizang13-2.mp4', poster: '/jing/shorts/dizang13-2.jpg', yt: 'gYNJ_EONUS8', ytFrom: '2026-12-11' },
      { title: '见地藏像念地藏名，经里列了二十八种好处', src: '/jing/shorts/dizang13-3.mp4', poster: '/jing/shorts/dizang13-3.jpg', yt: 'hDw8YU_YmsA', ytFrom: '2026-12-12' },
    ],
    faqs: [
      { q: '地藏经有几品、多少字？', a: `全经十三品，本页经文按 CBETA 与汉传通行本两源对照校订，共 ${dizang.charCount} 字（不算标点）。` },
      { q: '一次念不完怎么办？', a: '可以一次念一品，隔天接着念下一品。点经文里任意一句，音频会从那一句开始。' },
      { q: '跟读和默读有什么不同？', a: '跟读是跟着声音念出声，适合刚开始学、想把字音念熟；默读是不出声，眼看字幕、心里念，不方便出声时也能做。两种都可以，按自己的情况选。' },
    ],
  },
]

export const SUTRA_BY_SLUG = Object.fromEntries(SUTRAS.map((s) => [s.slug, s]))

// 去掉标点的纯经文，用于结构化数据和预渲染
export function sutraPlainText(sutra) {
  return sutra.lines.map((l) => l.text).join('')
}

// ── 诵经页和念经页的分工（同一部经两个地址，标题和第一句要明显不同，免得两页抢同一批搜索词）──
// /jing/<slug>/：主打「听女声读诵、看唱诵视频，跟着声音念」，经文附在下面；
// /nianjing/<slug>/：主打「全文 + 拼音（繁体页注音）+ 自己出声念、页面听你念到哪里」。
// 两页内容不同（一边是录音和视频，一边是逐字注音和语音跟读），各自 canonical，互相链接。
const JING_PARTS = { jingang: '三十二分', dizang: '十三品', lengyan: '五会' }
// 常用名和经名一样的，标题里换成全称
const JING_NAME = { wangsheng: '拔一切业障根本得生净土陀罗尼', shixiaozhou: '早课十小咒' }

/** 这一页有没有唱诵（唱诵视频、唱诵录音、心经音乐版） */
export function sutraHasSing(s) {
  return [...(s.videos || []), ...(s.audio || [])].some((v) => /唱诵|音乐/.test(v.label))
}

/** 同一部经的念经页 slug（没有就是 ''） */
export function nianjingSlugFor(s) {
  return nianjingFor(s)?.slug || ''
}
function nianjingFor(s) {
  return NIANJING.find((n) => n.jingSlug === s.slug) || null
}

/**
 * 诵经页文案：title、description、H1、H1 下第一句、到念经页的链接。都写简体，繁体页显示/预渲染时再转。
 * hant：繁体页用的版本（「视频」写成「影片」，链接说注音版）。
 */
export function jingCopy(s, { hant = false } = {}) {
  if (s.singOnly) {
    const v = hant ? '影片' : '视频'
    return {
      title: `${s.title}全文（${hant ? '附拼音' : '带拼音'}）｜${s.name} 唱诵${v}，跟着念`,
      heading: `${s.title}全文与唱诵`,
      lead: `${s.name}的唱诵${v}，大字幕带拼音，可以跟着唱，也可以默念。下面附全文 ${s.lines.length} 句、${s.charCount} 字，可以打开拼音。`,
      description: `${s.title}全文带拼音，附唱诵${v}，可跟唱、可默念。${s.intro}`.slice(0, 160),
      nianjingLink: null,
    }
  }
  const sing = sutraHasSing(s)
  const njItem = nianjingFor(s)
  const nj = njItem?.slug || ''
  const parts = JING_PARTS[s.slug] ? ` ${JING_PARTS[s.slug]}` : ''
  const name = JING_NAME[s.slug] || s.name
  const vid = hant ? '影片' : '视频'
  const media = sing ? '读诵、唱诵' : '读诵'
  const title = nj
    ? `${s.title}${media}${vid}｜${name}${parts} 女声读诵${sing ? '、唱诵版' : ''}，跟着念`
    : `${s.title}全文（${hant ? '附拼音' : '带拼音'}）｜${name}${parts}，女声读诵${vid}`
  const heading = nj ? `${s.title}${sing ? '读诵与唱诵' : '读诵'}` : `${s.title}全文与读诵`
  const audioNote = s.audio?.length ? '；读诵录音播放时，当前一句会亮起，点哪一句就从哪一句听' : ''
  const lead = `${name}的女声读诵${vid}${sing ? '，还有唱诵版' : ''}${audioNote}。可以跟着声音念出声，也可以默读。下面附全文 ${s.lines.length} 句、${s.charCount} 字，可以打开拼音。`
  const description = `${name}${parts}：女声读诵${vid}${sing ? `、唱诵${vid}` : ''}${s.audio?.length ? '和读诵录音，播放时经文逐句亮起' : ''}，可跟读、可默读；附全文 ${s.lines.length} 句、${s.charCount} 字，可显示拼音。${s.intro}`.slice(0, 160)
  const nianjingLink = nj
    ? {
        path: `/nianjing/${nj}`,
        label: hant
          ? `想看每个字的注音、自己出声念（页面听你念到哪里）：${njItem.title}全文（注音版）→`
          : `想看每个字的拼音、自己出声念（页面听你念到哪里）：${njItem.title}全文（带拼音）→`,
      }
    : null
  return { title, heading, lead, description, nianjingLink }
}
