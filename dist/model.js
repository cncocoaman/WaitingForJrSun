const DAY=86400000,parse=s=>new Date(s+'T00:00:00Z'),fmt=d=>d.toISOString().slice(0,10),add=(s,n)=>fmt(new Date(+parse(s)+n*DAY)),today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai'}).format(new Date());
const PLAN=[
['early','早孕超声',7,1,6,0,9,0,1,14,'确认妊娠位置、胎数、胎芽和胎心，核对孕周。无症状时可按计划就诊；有腹痛出血应提前就医。经腹是否憋尿、是否抽血空腹，预约时确认。'],
['book','首次系统产检与建档',9,1,6,0,12,6,1,14,'询问病史、用药和家族史；办理医院建档及社区母子健康手册。按医嘱检查血常规、尿常规、ABO/Rh血型、肝肾功能、血糖、乙肝、梅毒、HIV；甲功、丙肝等按医院及个体情况。抽血是否空腹提前确认。'],
['nt','NT超声',12,1,11,0,13,6,1,28,'测量胎儿颈项透明层，评估早孕结构及染色体异常风险。NT不是确诊；不能替代系统超声。节假日号源需提前确认。可在同次就诊时咨询大排畸预约。'],
['anatomybook','预约胎儿系统超声（大排畸）',12,1,11,0,13,6,1,21,'与NT检查同次就诊时，向医院咨询并预约孕20—24周的胎儿系统超声（大排畸）。实际以医院开放日期、孕周及医生要求为准。此条是预约任务，不是大排畸检查本身。'],
['nipt','染色体筛查方案 / NIPT选择',12,1,10,0,20,6,1,14,'与医生选择一种合适的染色体筛查路径。NIPT国际可从10周起，国内医院常从12周起接受，具体适用孕周按医院要求；本计划安排12周。若选择中孕血清筛查，通常15–20+6周，须核实本院窗口。NIPT是筛查而非诊断，阳性需遗传咨询；不替代NT和大排畸，避免无指征重复同类筛查。'],
['r16','16周常规复诊',16,1,16,0,17,6,0,7,'评估血压、体重、胎心和症状，按需尿检；核对筛查结果。未完成染色体筛查者及时咨询，必要时由医生安排产前诊断。'],
['r20','20周常规复诊',20,1,20,0,21,6,0,7,'常规评估血压、体重、胎心及宫高等；确认系统超声预约和既往检查结果。'],
['anatomy','胎儿系统超声 · 大排畸',21,1,20,0,24,0,1,42,'系统筛查胎儿结构，通常20–24周进行。计划在孕12周做NT时预约本项检查；胎位影响观察时可能需要复查。超声无法排除所有异常。'],
['ogtt','75g糖耐量试验 · OGTT',25,1,24,0,28,0,1,14,'筛查妊娠期糖尿病；检查前正常饮食活动，禁食时长及饮水要求按医院执行（通常至少8小时）。按流程测空腹、服糖后1小时及2小时血糖；预留半天，勿自行限糖准备。'],
['r28','28周复诊与血尿复查',28,1,28,0,29,6,0,7,'复核血常规、尿检及糖耐结果，评估贫血和胎儿生长。Rh阴性者与医生讨论抗体筛查及抗D管理；是否生长超声按医嘱。'],
['r30','30周常规复诊',30,1,30,0,31,6,0,7,'评估血压、体重、胎心、宫高及胎动；按需尿检。开始了解胎动的日常规律，异常及时联系医生。'],
['r32','32周复诊与生长评估',32,1,32,0,33,6,0,7,'评估胎儿生长、胎位，按需安排超声。胎心监护起始时间依风险及医院流程，不统一要求32周开始。'],
['r34','34周常规复诊',34,1,34,0,35,6,0,7,'常规产科评估，讨论分娩医院、入院材料和就医交通；确认GBS筛查时间。'],
['gbs','GBS筛查与36周复诊',36,1,36,0,37,6,1,14,'阴道及直肠拭子筛查B族链球菌，通常无需空腹。不同医院可在35–37周安排；阳性需告知分娩团队，由医生决定分娩时抗菌药预防。评估胎位，按医嘱胎心监护。'],
['r37','37周复诊',37,1,37,0,37,6,0,7,'足月后常规评估及按医嘱胎心监护；核对GBS结果和临产就医指征。'],
['r38','38周复诊',38,1,38,0,38,6,0,7,'评估母胎情况，按医嘱胎心监护、尿检或超声；确认分娩计划。'],
['r39','39周复诊',39,1,39,0,39,6,0,7,'每周复诊按医院安排，关注胎动、流液和规律宫缩。准备证件、报告和待产物品。'],
['r40','预产期评估',40,0,40,0,40,6,1,7,'预产期不是必须分娩日。与医生明确超过预产期后的复查频率、监测及引产计划，不自行等待到某个固定日期。'],
['r41','未分娩随访 / 医生决定处理',41,0,41,0,41,0,1,7,'仅在尚未分娩时适用；须提前与医生确定监测及分娩处理时间。不能依赖本工具自行延期。']
];
function dates(p){let base=add(state.due,-280),start=add(base,p[4]*7+p[5]),end=add(base,p[6]*7+p[7]),target=add(base,p[2]*7+p[3]);let sat=[];for(let d=start;d<=end;d=add(d,1))if(parse(d).getUTCDay()===6)sat.push(d);let date=p[0]==='r40'||p[0]==='r41'?target:(sat.sort((a,b)=>Math.abs(+parse(a)-+parse(target))-Math.abs(+parse(b)-+parse(target)))[0]||target);return{start,end,date}}
function week(s){let n=Math.floor((+parse(s)-+parse(add(state.due,-280)))/DAY);return n<0?'孕期尚未开始':Math.floor(n/7)+'周+'+n%7+'天'}

const fieldsDefault = {done:false, booked:false, appt:'', note:''};
const fieldNames = Object.keys(fieldsDefault);
const timestamp = t => Number.isSafeInteger(t) && t >= 0 && t < 8640000000000000;
function validDate(s) {
  return typeof s === 'string' && /^20\d\d-\d\d-\d\d$/.test(s) &&
    Number.isFinite(+parse(s)) && fmt(parse(s)) === s;
}
function valid(s) {
  if (!s || (s.restoredAt !== undefined && !timestamp(s.restoredAt)) || s.schema !== 1 || !(s.due === '' || validDate(s.due)) || !timestamp(s.dueAt)
      || !s.records || typeof s.records !== 'object' || Array.isArray(s.records)) return false;
  return Object.entries(s.records).every(([id,r]) =>
    PLAN.some(p => p[0] === id) && r && typeof r.done === 'boolean' &&
    (r.booked === undefined || typeof r.booked === 'boolean') &&
    typeof r.note === 'string' && r.note.length <= 5000 &&
    (r.appt === '' || validDate(r.appt)) && timestamp(r.at) &&
    (r.times === undefined || (r.times && fieldNames.every(k => timestamp(r.times[k]) && r.times[k] <= r.at)))
  );
}
// Older backups have one modification time per visit. Keep that time for untouched fields.
function fieldTimes(r) {
  return Object.fromEntries(fieldNames.map(k => [k, r?.times?.[k] ?? r?.at ?? 0]));
}
function merge(a,b) {
  const result = structuredClone(a);
  if (b.dueAt > a.dueAt || (!a.due && !a.dueAt && b.due)) {
    result.due = b.due;
    result.dueAt = b.dueAt;
  }
  for (const [id, incoming] of Object.entries(b.records)) {
    const current = result.records[id];
    if (!current) {
      result.records[id] = structuredClone(incoming);
      continue;
    }
    const times = fieldTimes(incoming);
    current.times = fieldTimes(current);
    for (const field of fieldNames) {
      if (times[field] <= current.times[field]) continue;
      current[field] = incoming[field] ?? fieldsDefault[field];
      current.times[field] = times[field];
    }
    current.at = Math.max(current.at, incoming.at);
  }
  return result;
}
if (typeof module !== 'undefined') module.exports = {valid, merge};
