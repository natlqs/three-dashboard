/**
 * data.js - 模拟数据生成器
 * 为大屏各图表 / KPI 提供可随时间变化的仿真数据
 */
window.FakeData = (function () {
  "use strict";

  // 在 [min, max) 区间生成随机整数
  function randInt(min, max) {
    return Math.floor(min + Math.random() * (max - min));
  }

  // 在 [min, max) 区间生成随机浮点数
  function randFloat(min, max) {
    return min + Math.random() * (max - min);
  }

  // 围绕基准值抖动，避免数据跳变过大
  function jitter(base, amplitude) {
    return Math.max(0, Math.round(base + (Math.random() - 0.5) * 2 * amplitude));
  }

  // ---------- KPI ----------
  var kpi = {
    output: randInt(46000, 52000),
    devices: randInt(1180, 1280),
    energy: randInt(28000, 32000),
    alarm: randInt(20, 40)
  };

  function nextKpi() {
    kpi.output += randInt(10, 120);
    kpi.devices = jitter(kpi.devices, 6);
    kpi.energy = Math.max(20000, kpi.energy + randInt(-150, 200));
    kpi.alarm = Math.max(0, kpi.alarm + randInt(-2, 3));
    return {
      output: kpi.output,
      devices: kpi.devices,
      energy: kpi.energy,
      alarm: kpi.alarm,
      // 涨跌幅（模拟）
      outputTrend: randFloat(2, 15),
      devicesTrend: randFloat(0.5, 4),
      energyTrend: -randFloat(1, 8),
      alarmTrend: -randFloat(2, 12)
    };
  }

  // ---------- 产能趋势（双序列折线） ----------
  function nextTrend() {
    var months = [];
    var plan = [];
    var actual = [];
    var base = 380;
    for (var i = 0; i < 12; i++) {
      months.push((i + 1) + "月");
      base += randInt(-30, 45);
      base = Math.max(220, Math.min(620, base));
      plan.push(base + randInt(-20, 20));
      actual.push(Math.round(base * randFloat(0.78, 1.08)));
    }
    return { months: months, plan: plan, actual: actual };
  }

  // ---------- 设备类型占比（环形图） ----------
  var deviceNames = ["数控机床", "工业机器人", "输送设备", "检测仪器", "动力设备"];
  function nextDevice() {
    var list = [];
    for (var i = 0; i < deviceNames.length; i++) {
      list.push({ name: deviceNames[i], value: randInt(80, 420) });
    }
    return list;
  }

  // ---------- 告警类型统计（柱状图） ----------
  var alarmNames = ["温度异常", "振动超限", "压力异常", "通信故障", "电流波动", "其他"];
  function nextAlarm() {
    var list = [];
    for (var i = 0; i < alarmNames.length; i++) {
      list.push(randInt(4, 38));
    }
    return list;
  }

  // ---------- 车间产量排行（横向条形） ----------
  var workshopNames = ["一车间", "二车间", "三车间", "四车间", "五车间", "六车间", "七车间", "八车间"];
  function nextRank() {
    var list = [];
    for (var i = 0; i < workshopNames.length; i++) {
      list.push({ name: workshopNames[i], value: randInt(300, 980) });
    }
    list.sort(function (a, b) { return b.value - a.value; });
    return list.slice(0, 6);
  }

  // ---------- 实时流量（滑动窗口折线） ----------
  var FLOW_WINDOW = 20;
  var flowSeriesA = [];
  var flowSeriesB = [];
  var flowTimes = [];

  function pad2(n) { return n < 10 ? "0" + n : "" + n; }

  function timeLabel(offsetSec) {
    var d = new Date(Date.now() - offsetSec * 1000);
    return pad2(d.getHours()) + ":" + pad2(d.getMinutes()) + ":" + pad2(d.getSeconds());
  }

  // 初始化滑动窗口
  (function initFlow() {
    for (var i = FLOW_WINDOW - 1; i >= 0; i--) {
      flowTimes.push(timeLabel(i * 3));
      flowSeriesA.push(randInt(800, 1500));
      flowSeriesB.push(randInt(400, 900));
    }
  })();

  // 追加一个新点并丢弃最旧的点
  function nextFlow() {
    var lastA = flowSeriesA[flowSeriesA.length - 1];
    var lastB = flowSeriesB[flowSeriesB.length - 1];
    var nextA = Math.max(500, Math.min(2000, lastA + randInt(-180, 200)));
    var nextB = Math.max(200, Math.min(1400, lastB + randInt(-140, 160)));
    flowTimes.push(timeLabel(0));
    flowSeriesA.push(nextA);
    flowSeriesB.push(nextB);
    if (flowTimes.length > FLOW_WINDOW) {
      flowTimes.shift();
      flowSeriesA.shift();
      flowSeriesB.shift();
    }
    return {
      times: flowTimes.slice(),
      network: flowSeriesA.slice(),
      orders: flowSeriesB.slice()
    };
  }

  return {
    nextKpi: nextKpi,
    nextTrend: nextTrend,
    nextDevice: nextDevice,
    nextAlarm: nextAlarm,
    nextRank: nextRank,
    nextFlow: nextFlow
  };
})();
