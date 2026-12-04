import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const apiBase = 'http://127.0.0.1:8080/api/v1/companionship/appointments';
const token = 'demo-companionship-token-2026';
const demoRoot = path.resolve(import.meta.dirname, '../docs/demo');

async function findOrder(orderNo) {
  const response = await fetch(
    `${apiBase}?orderNo=${encodeURIComponent(orderNo)}`,
    {
      headers: { Authorization: `Bearer ${token}` },
    },
  );
  const payload = await response.json();

  if (!response.ok) {
    throw new Error(`查询 ${orderNo} 失败：HTTP ${response.status}`);
  }

  return payload.items.find((item) => item.orderNo === orderNo) ?? null;
}

function pass(condition) {
  return condition ? '部分通过（管理台）' : '未通过';
}

const unauthorized = await fetch(apiBase);
const scenarios = [];

const a = await findOrder('ZBXY-DAY1-A-20261202');
scenarios.push({
  id: 'A',
  orderNo: 'ZBXY-DAY1-A-20261202',
  expected: '老人同意，学生甲接单，后台显示学生甲和已接单',
  actual: `状态=${a?.statusLabel}，学生=${a?.studentDisplayName}，老人确认=${a?.elder.confirmed}`,
  result: pass(
    a?.statusKey === 'accepted' &&
      a?.studentDisplayName === '学生甲' &&
      a?.elder.confirmed === true,
  ),
  owner: '学生端/家属端需继续验证同步展示；管理台读取通过',
});

const b = await findOrder('ZBXY-DAY1-B-20261202');
scenarios.push({
  id: 'B',
  orderNo: 'ZBXY-DAY1-B-20261202',
  expected: '老人拒绝，后台显示已拒绝，学生端不可见',
  actual: `状态=${b?.statusLabel}，学生=${b?.studentDisplayName ?? '无'}`,
  result: pass(b?.statusKey === 'rejected' && b?.studentDisplayName === null),
  owner: '学生端可见性尚无接口，需学生端补验',
});

const c = await findOrder('ZBXY-DAY1-C-20261202');
scenarios.push({
  id: 'C',
  orderNo: 'ZBXY-DAY1-C-20261202',
  expected: '无学生覆盖完整时段，后台仍可找到待接单，家属端可见状态',
  actual: `状态=${c?.statusLabel}，学生=${c?.studentDisplayName ?? '无'}`,
  result: pass(c?.statusKey === 'pending' && c?.studentDisplayName === null),
  owner: '家属端状态页尚未联调，需家属端补验',
});

const d = await findOrder('ZBXY-DAY1-D-20261202');
scenarios.push({
  id: 'D',
  orderNo: 'ZBXY-DAY1-D-20261202',
  expected: '两名学生并发接单仅一人成功，三端一致',
  actual: `后台读取到最终学生=${d?.studentDisplayName ?? '无'}；当前只有单值 providerId，无并发接单接口/唯一约束`,
  result: '阻塞',
  owner: '后端需提供原子接单接口与学生端错误契约',
});

const demoOrder = (
  await readFile(path.join(demoRoot, 'demo-order.txt'), 'utf8')
).trim();
const demo = await findOrder(demoOrder);

await mkdir(demoRoot, { recursive: true });
const report = {
  generatedAt: new Date().toISOString(),
  dataSource: 'easyappointments.appointments',
  mockData: false,
  demoOrder,
  halfDayIntegration: {
    expected: '家属端创建预约后，管理台按同一订单号找到',
    orderNo: demoOrder,
    actual: demo
      ? `后台找到订单，状态=${demo.statusLabel}，老人=${demo.elderlyDisplayName}`
      : '后台未找到订单',
    result: demo ? '通过' : '未通过',
  },
  adminAuth: {
    anonymousStatus: unauthorized.status,
    result: unauthorized.status === 401 ? '通过' : '未通过',
  },
  scenarios,
};

await writeFile(
  path.join(demoRoot, 'scenario-results.json'),
  `${JSON.stringify(report, null, 2)}\n`,
  'utf8',
);

console.log(JSON.stringify(report, null, 2));
