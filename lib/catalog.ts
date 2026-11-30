import type { Guide, Hotel } from './chat'

type Destination = { name: string; aliases: RegExp; hotels: Hotel[]; guide: Guide['items'] }

// Fictional properties and sample prices. This catalog is independent of inventory systems.
export const destinations: Destination[] = [
  {
    name: '大阪',
    aliases: /大阪|难波|難波|梅田|osaka|namba/i,
    hotels: [
      { name: '难波站前旅居', area: '难波 · 近车站', price: 620, description: '适合第一次来大阪，餐饮和购物集中。', tags: ['近地铁', '双人出游'] },
      { name: '道顿堀河畔酒店', area: '难波 · 道顿堀', price: 780, description: '适合晚上步行逛道顿堀与心斋桥。', tags: ['市中心', '步行方便'] },
      { name: '梅田北城酒店', area: '梅田 · 大阪站周边', price: 910, description: '适合以大阪为据点，安排京都或神户一日游。', tags: ['城际交通', '购物'] },
    ],
    guide: [
      { title: '住宿区域', text: '喜欢逛街和夜间餐饮，可以先看难波。计划多次搭城际列车，可优先比较梅田。' },
      { title: '机场交通', text: '出发前按抵达航站楼和酒店位置比较铁路与巴士，搭末班车时预留取行李和通关时间。' },
      { title: '行李和时间', text: '把箱子尺寸、车站电梯位置和酒店入住时间一起纳入路线安排。' },
    ],
  },
  {
    name: '东京',
    aliases: /东京|東京|新宿|上野|银座|銀座|涩谷|渋谷|tokyo|shinjuku/i,
    hotels: [
      { name: '上野公园旅居', area: '上野 · 车站周边', price: 740, description: '适合安排博物馆、公园和浅草游览。', tags: ['近车站', '博物馆'] },
      { name: '新宿西口酒店', area: '新宿 · 西口', price: 960, description: '适合住在交通枢纽附近，方便多条线路换乘。', tags: ['交通枢纽', '购物'] },
      { name: '银座中央酒店', area: '银座 · 东银座', price: 1190, description: '方便安排市中心购物和餐饮行程。', tags: ['市中心', '餐饮'] },
    ],
    guide: [
      { title: '确认抵达机场', text: '先确认是成田还是羽田，再以酒店附近车站为终点规划路线。' },
      { title: '区域选择', text: '上野适合公园和博物馆行程。新宿线路密集，换乘时建议提前记下出口。' },
      { title: '市区出行', text: '同名车站可能由不同运营方使用，查看导航时同时确认线路名和进出站位置。' },
    ],
  },
  {
    name: '香港',
    aliases: /香港|港岛|港島|油麻地|尖沙咀|hong\s*kong/i,
    hotels: [
      { name: '油麻地庭院旅居', area: '九龙 · 油麻地', price: 630, description: '适合公共交通出行和探索街区餐饮。', tags: ['近港铁', '街区餐饮'] },
      { name: '尖沙咀海港旅店', area: '九龙 · 尖沙咀', price: 850, description: '适合安排海滨散步、博物馆和购物。', tags: ['海滨散步', '购物'] },
    ],
    guide: [
      { title: '住宿区域', text: '以九龙海滨和博物馆为主，可以先看尖沙咀。安排多段港岛行程时，可以比较港岛线路附近。' },
      { title: '交通和支付', text: '保存酒店的中英文地址，并提前了解交通卡和移动支付选项。' },
    ],
  },
  {
    name: '新加坡',
    aliases: /新加坡|狮城|獅城|牛车水|牛車水|滨海湾|濱海灣|singapore/i,
    hotels: [
      { name: '牛车水庭院酒店', area: '牛车水 · 近地铁', price: 890, description: '适合周末城市漫步和体验熟食中心。', tags: ['近地铁', '街区餐饮'] },
      { name: '滨海湾花园旅居', area: '滨海湾 · 市中心', price: 1390, description: '适合安排滨海湾周边景点和夜间散步。', tags: ['市中心', '周末出游'] },
    ],
    guide: [
      { title: '行前准备', text: '查阅官方入境要求，保存酒店订单和返程安排，并准备适配的充电转换头。' },
      { title: '机场与市区交通', text: '按行李数量和到达时间比较轨道交通、出租车和接送选项。' },
      { title: '日常安排', text: '日间行程留出避暑和阵雨备选，熟食中心可备少量现金。' },
    ],
  },
]

export const japanGuide: Guide = {
  title: '日本行前准备',
  items: [
    { title: '证件与入境', text: '按护照类型和行程向官方渠道核对签证、入境申报及海关要求，保存行程与首晚住宿信息。' },
    { title: '抵达后的交通', text: '先确认落地机场和市区的住宿地址，再比较进城铁路与巴士。晚班机要预留通关时间。' },
    { title: '连接与支付', text: '提前准备移动网络、离线地址、银行卡和少量现金。' },
  ],
}
