/**
 * main.js - 入口装配
 * 负责：实时时钟 / KPI 翻牌动画 / 定时刷新调度 / 启动各模块
 */
(function () {
  "use strict";

  // ---------- 实时时钟 ----------
  var WEEKDAYS = ["星期日", "星期一", "星期二", "星期三", "星期四", "星期五", "星期六"];

  function pad2(n) { return n < 10 ? "0" + n : "" + n; }

  function tickClock() {
    var now = new Date();
    var dateEl = document.getElementById("date-str");
    var timeEl = document.getElementById("time-str");
    if (dateEl) {
      dateEl.textContent =
        now.getFullYear() + "-" + pad2(now.getMonth() + 1) + "-" + pad2(now.getDate()) +
        " " + WEEKDAYS[now.getDay()];
    }
    if (timeEl) {
      timeEl.textContent =
        pad2(now.getHours()) + ":" + pad2(now.getMinutes()) + ":" + pad2(now.getSeconds());
    }
  }

  // ---------- KPI 数字翻牌动画 ----------
  // 从 current 动画到 next，持续 duration 毫秒
  var kpiAnimState = {};   // id -> 当前显示值

  function animateNumber(id, next, duration, formatter) {
    var el = document.getElementById(id);
    if (!el) return;
    var from = typeof kpiAnimState[id] === "number" ? kpiAnimState[id] : 0;
    var start = performance.now();
    duration = duration || 900;

    function step(now) {
      var t = Math.min(1, (now - start) / duration);
      // easeOutCubic
      var eased = 1 - Math.pow(1 - t, 3);
      var val = Math.round(from + (next - from) * eased);
      el.textContent = formatter ? formatter(val) : val.toLocaleString();
      if (t < 1) {
        requestAnimationFrame(step);
      } else {
        kpiAnimState[id] = next;
      }
    }
    requestAnimationFrame(step);
  }

  // 趋势徽标：up/down + 数值，good 表示“下降是好事”（如能耗、告警）
  function setTrend(id, value, goodWhenDown) {
    var el = document.getElementById(id);
    if (!el) return;
    var up = value >= 0;
    var abs = Math.abs(value).toFixed(1);
    el.textContent = (up ? "▲ " : "▼ ") + abs + "%";
    el.className = "kpi-trend " + (up ? "up" : "down");
    // 能耗/告警下降是正面指标
    if (goodWhenDown && !up) {
      el.className += " good";
    }
  }

  function refreshKpi() {
    var d = FakeData.nextKpi();
    animateNumber("kpi-output", d.output, 900);
    animateNumber("kpi-devices", d.devices, 900);
    animateNumber("kpi-energy", d.energy, 900);
    animateNumber("kpi-alarm", d.alarm, 900);
    setTrend("kpi-output-trend", d.outputTrend, false);
    setTrend("kpi-devices-trend", d.devicesTrend, false);
    setTrend("kpi-energy-trend", d.energyTrend, true);
    setTrend("kpi-alarm-trend", d.alarmTrend, true);
  }

  // ---------- 启动 ----------
  function boot() {
    console.log("[Main] booting...");

    // 3D 场景（WebGL 不可用时也不影响图表）
    if (window.Scene3D) {
      Scene3D.init();
    }

    // 图表
    if (window.DashboardCharts) {
      if (DashboardCharts.init()) {
        DashboardCharts.renderAll();
      }
    }

    // 时钟
    tickClock();
    setInterval(tickClock, 1000);

    // KPI 首次刷新 + 定时增量刷新
    refreshKpi();
    setInterval(refreshKpi, 3000);
    setInterval(function () {
      if (window.DashboardCharts) DashboardCharts.refresh();
    }, 3000);
    // 趋势图变化慢一些，每 15 秒重算一次
    setInterval(function () {
      if (window.DashboardCharts) DashboardCharts.setTrend(FakeData.nextTrend());
    }, 15000);

    console.log("[Main] booted");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
