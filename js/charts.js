/**
 * charts.js - ECharts 图表模块
 * 负责 5 个图表的初始化 / 数据更新 / 窗口缩放
 */
window.DashboardCharts = (function () {
  "use strict";

  var charts = {};   // id -> echarts 实例

  // ---------- 公共主题 ----------
  var C = {
    cyan: "#00e4ff",
    blue: "#2f8bff",
    amber: "#ffb428",
    green: "#38e8a0",
    purple: "#7a5cff",
    text: "#8fbfe8",
    axisLine: "rgba(70, 130, 210, 0.35)",
    splitLine: "rgba(60, 110, 190, 0.16)"
  };

  function gradient(stops) {
    return new echarts.graphic.LinearGradient(0, 0, 0, 1, stops);
  }

  // 所有图表公用的坐标轴样式
  function baseAxis() {
    return {
      axisLine: { lineStyle: { color: C.axisLine } },
      axisTick: { show: false },
      axisLabel: { color: C.text, fontSize: 11 },
      splitLine: { lineStyle: { color: C.splitLine } }
    };
  }

  var tooltipBase = {
    trigger: "axis",
    backgroundColor: "rgba(4, 20, 48, 0.92)",
    borderColor: "rgba(0, 180, 255, 0.45)",
    borderWidth: 1,
    textStyle: { color: "#dff2ff", fontSize: 12 },
    axisPointer: { type: "shadow", shadowStyle: { color: "rgba(0, 150, 255, 0.08)" } }
  };

  function make(id) {
    var el = document.getElementById(id);
    if (!el) return null;
    charts[id] = echarts.init(el);
    return charts[id];
  }

  // ---------- 产能趋势（双折线 + 渐变面积） ----------
  function setTrend(data) {
    var c = charts["chart-trend"];
    if (!c) return;
    c.setOption({
      tooltip: tooltipBase,
      legend: {
        data: ["计划产量", "实际产量"],
        textStyle: { color: C.text, fontSize: 11 },
        itemWidth: 14,
        itemHeight: 8,
        top: 0,
        right: 0
      },
      grid: { left: 40, right: 12, top: 28, bottom: 22 },
      xAxis: Object.assign(baseAxis(), {
        type: "category",
        boundaryGap: false,
        data: data.months,
        splitLine: { show: false }
      }),
      yAxis: Object.assign(baseAxis(), { type: "value" }),
      series: [
        {
          name: "计划产量",
          type: "line",
          smooth: true,
          symbol: "none",
          lineStyle: { width: 2, color: C.cyan },
          areaStyle: {
            color: gradient([
              { offset: 0, color: "rgba(0, 228, 255, 0.32)" },
              { offset: 1, color: "rgba(0, 228, 255, 0)" }
            ])
          },
          data: data.plan
        },
        {
          name: "实际产量",
          type: "line",
          smooth: true,
          symbol: "none",
          lineStyle: { width: 2, color: C.amber },
          areaStyle: {
            color: gradient([
              { offset: 0, color: "rgba(255, 180, 40, 0.22)" },
              { offset: 1, color: "rgba(255, 180, 40, 0)" }
            ])
          },
          data: data.actual
        }
      ]
    }, true);
  }

  // ---------- 设备类型占比（环形图） ----------
  function setDevice(list) {
    var c = charts["chart-device"];
    if (!c) return;
    var total = 0;
    for (var i = 0; i < list.length; i++) total += list[i].value;
    var colors = [C.cyan, C.blue, C.green, C.amber, C.purple];
    c.setOption({
      tooltip: {
        trigger: "item",
        backgroundColor: "rgba(4, 20, 48, 0.92)",
        borderColor: "rgba(0, 180, 255, 0.45)",
        textStyle: { color: "#dff2ff", fontSize: 12 },
        formatter: "{b}<br/>{c} 台 ({d}%)"
      },
      legend: {
        orient: "vertical",
        right: 4,
        top: "middle",
        textStyle: { color: C.text, fontSize: 11 },
        itemWidth: 10,
        itemHeight: 10,
        formatter: function (name) {
          for (var j = 0; j < list.length; j++) {
            if (list[j].name === name) return name + " " + list[j].value;
          }
          return name;
        }
      },
      graphic: [
        {
          type: "text",
          left: "28%",
          top: "40%",
          style: {
            text: total.toLocaleString(),
            fill: "#eaf7ff",
            fontSize: 24,
            fontWeight: "bold",
            textAlign: "center"
          }
        },
        {
          type: "text",
          left: "28%",
          top: "56%",
          style: {
            text: "设备总数(台)",
            fill: C.text,
            fontSize: 11,
            textAlign: "center"
          }
        }
      ],
      series: [
        {
          type: "pie",
          radius: ["52%", "72%"],
          center: ["32%", "50%"],
          label: { show: false },
          itemStyle: {
            borderColor: "rgba(2, 12, 32, 0.9)",
            borderWidth: 2
          },
          data: list.map(function (item, idx) {
            return {
              name: item.name,
              value: item.value,
              itemStyle: { color: colors[idx % colors.length] }
            };
          })
        }
      ]
    }, true);
  }

  // ---------- 告警类型统计（渐变柱状图） ----------
  var alarmNames = ["温度异常", "振动超限", "压力异常", "通信故障", "电流波动", "其他"];
  function setAlarm(values) {
    var c = charts["chart-alarm"];
    if (!c) return;
    c.setOption({
      tooltip: tooltipBase,
      grid: { left: 44, right: 14, top: 16, bottom: 24 },
      xAxis: Object.assign(baseAxis(), {
        type: "category",
        data: alarmNames,
        axisLabel: { color: C.text, fontSize: 10, interval: 0, rotate: 24 },
        splitLine: { show: false }
      }),
      yAxis: Object.assign(baseAxis(), { type: "value" }),
      series: [
        {
          name: "告警次数",
          type: "bar",
          barWidth: 12,
          itemStyle: {
            borderRadius: [6, 6, 0, 0],
            color: gradient([
              { offset: 0, color: "#00e4ff" },
              { offset: 1, color: "rgba(0, 100, 255, 0.25)" }
            ]),
            shadowColor: "rgba(0, 200, 255, 0.5)",
            shadowBlur: 8
          },
          data: values
        }
      ]
    }, true);
  }

  // ---------- 车间产量排行（横向条形） ----------
  function setRank(list) {
    var c = charts["chart-rank"];
    if (!c) return;
    // 反转，使第一名显示在最上方
    var names = [];
    var values = [];
    for (var i = list.length - 1; i >= 0; i--) {
      names.push(list[i].name);
      values.push(list[i].value);
    }
    c.setOption({
      tooltip: tooltipBase,
      grid: { left: 8, right: 46, top: 8, bottom: 8, containLabel: true },
      xAxis: {
        type: "value",
        show: false
      },
      yAxis: {
        type: "category",
        data: names,
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { color: C.text, fontSize: 12 }
      },
      series: [
        {
          name: "产量",
          type: "bar",
          barWidth: 12,
          label: {
            show: true,
            position: "right",
            color: "#dff2ff",
            fontSize: 12,
            formatter: "{c}"
          },
          itemStyle: {
            borderRadius: [0, 6, 6, 0],
            color: function (params) {
              // 从第一名到末名：亮青 -> 暗蓝
              var t = params.dataIndex / Math.max(1, values.length - 1);
              var from = [0, 228, 255];
              var to = [30, 80, 180];
              var rgbArr = [];
              for (var k = 0; k < 3; k++) {
                rgbArr.push(Math.round(from[k] + (to[k] - from[k]) * t));
              }
              return "rgb(" + rgbArr.join(",") + ")";
            }
          },
          data: values
        }
      ]
    }, true);
  }

  // ---------- 实时流量监控（滑动窗口双折线） ----------
  function setFlow(data) {
    var c = charts["chart-flow"];
    if (!c) return;
    c.setOption({
      tooltip: tooltipBase,
      legend: {
        data: ["网络流量", "订单流量"],
        textStyle: { color: C.text, fontSize: 11 },
        itemWidth: 14,
        itemHeight: 8,
        top: 0,
        right: 0
      },
      grid: { left: 46, right: 16, top: 28, bottom: 24 },
      xAxis: Object.assign(baseAxis(), {
        type: "category",
        boundaryGap: false,
        data: data.times,
        axisLabel: { color: C.text, fontSize: 10 },
        splitLine: { show: false }
      }),
      yAxis: Object.assign(baseAxis(), { type: "value" }),
      series: [
        {
          name: "网络流量",
          type: "line",
          smooth: true,
          showSymbol: false,
          lineStyle: { width: 2, color: C.cyan },
          areaStyle: {
            color: gradient([
              { offset: 0, color: "rgba(0, 228, 255, 0.28)" },
              { offset: 1, color: "rgba(0, 228, 255, 0)" }
            ])
          },
          data: data.network
        },
        {
          name: "订单流量",
          type: "line",
          smooth: true,
          showSymbol: false,
          lineStyle: { width: 2, color: C.green },
          areaStyle: {
            color: gradient([
              { offset: 0, color: "rgba(56, 232, 160, 0.2)" },
              { offset: 1, color: "rgba(56, 232, 160, 0)" }
            ])
          },
          data: data.orders
        }
      ]
    }, true);
  }

  // ---------- 初始化 / 刷新 / 自适应 ----------
  function init() {
    if (!window.echarts) {
      console.error("[Charts] echarts not loaded");
      return false;
    }
    make("chart-trend");
    make("chart-device");
    make("chart-alarm");
    make("chart-rank");
    make("chart-flow");
    window.addEventListener("resize", resize);
    console.log("[Charts] initialized");
    return true;
  }

  function resize() {
    for (var id in charts) {
      if (charts.hasOwnProperty(id) && charts[id]) {
        charts[id].resize();
      }
    }
  }

  // 一次性拉取所有数据并渲染首屏
  function renderAll() {
    setTrend(FakeData.nextTrend());
    setDevice(FakeData.nextDevice());
    setAlarm(FakeData.nextAlarm());
    setRank(FakeData.nextRank());
    setFlow(FakeData.nextFlow());
  }

  // 定时增量刷新
  function refresh() {
    setDevice(FakeData.nextDevice());
    setAlarm(FakeData.nextAlarm());
    setRank(FakeData.nextRank());
    setFlow(FakeData.nextFlow());
  }

  return {
    init: init,
    renderAll: renderAll,
    refresh: refresh,
    resize: resize,
    setTrend: setTrend
  };
})();


