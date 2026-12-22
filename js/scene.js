/**
 * scene.js - Three.js 3D 背景场景
 * 包含：粒子地球 / 大气辉光 / 贝塞尔飞线(彗尾动画) / 落点脉冲
 *       星空 / 旋转光环 / 地面网格 / 自研相机控制(拖拽 + 滚轮)
 */
window.Scene3D = (function () {
  "use strict";

  var renderer, scene, camera, world;
  var clock;
  var arcs = [];          // 飞线对象
  var pulses = [];        // 落点脉冲
  var rings = [];         // 光环
  var grid;               // 地面网格
  var glowTexture;        // 共享辉光贴图

  // 相机球坐标控制
  var camState = {
    theta: 0.35,        // 水平角
    phi: 1.35,          // 垂直角（0~PI）
    radius: 4.2,
    autoSpeed: 0.045,   // 自动环绕速度
    dragging: false,
    lastX: 0,
    lastY: 0
  };
  var target = {
    theta: camState.theta,
    phi: camState.phi,
    radius: camState.radius
  };

  var GLOBE_R = 1.0;

  // ---------- 工具函数 ----------

  // 创建径向辉光贴图
  function createGlowTexture(hex) {
    var size = 64;
    var canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    var ctx = canvas.getContext("2d");
    var g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    var c = new THREE.Color(hex);
    var rgb =
      Math.round(c.r * 255) + "," + Math.round(c.g * 255) + "," + Math.round(c.b * 255);
    g.addColorStop(0, "rgba(" + rgb + ",1)");
    g.addColorStop(0.3, "rgba(" + rgb + ",0.55)");
    g.addColorStop(1, "rgba(" + rgb + ",0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    return new THREE.CanvasTexture(canvas);
  }

  // 斐波那契球面均匀采样
  function fibSphere(n, radius) {
    var pts = [];
    var golden = Math.PI * (3 - Math.sqrt(5));
    for (var i = 0; i < n; i++) {
      var y = 1 - (i / (n - 1)) * 2;
      var rad = Math.sqrt(Math.max(0, 1 - y * y));
      var th = golden * i;
      pts.push(new THREE.Vector3(Math.cos(th) * rad * radius, y * radius, Math.sin(th) * rad * radius));
    }
    return pts;
  }

  // 随机球面点（半径 r）
  function randomPointOnSphere(r) {
    var u = Math.random();
    var v = Math.random();
    var theta = 2 * Math.PI * u;
    var phi = Math.acos(2 * v - 1);
    return new THREE.Vector3(
      r * Math.sin(phi) * Math.cos(theta),
      r * Math.cos(phi),
      r * Math.sin(phi) * Math.sin(theta)
    );
  }

  // ---------- 场景组件 ----------

  function buildStars() {
    var count = 2600;
    var positions = new Float32Array(count * 3);
    for (var i = 0; i < count; i++) {
      var r = 18 + Math.random() * 42;
      var p = randomPointOnSphere(r);
      positions[i * 3] = p.x;
      positions[i * 3 + 1] = p.y;
      positions[i * 3 + 2] = p.z;
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    var mat = new THREE.PointsMaterial({
      size: 0.16,
      map: glowTexture,
      color: 0x9fd8ff,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true
    });
    scene.add(new THREE.Points(geo, mat));
  }

  function buildGlobe() {
    // 1) 球面粒子点
    var n = 5200;
    var pts = fibSphere(n, GLOBE_R);
    var positions = new Float32Array(n * 3);
    var colors = new Float32Array(n * 3);
    var base = new THREE.Color(0x2fb8ff);
    var hot = new THREE.Color(0xffb428);
    for (var i = 0; i < n; i++) {
      var p = pts[i];
      positions[i * 3] = p.x;
      positions[i * 3 + 1] = p.y;
      positions[i * 3 + 2] = p.z;
      // 3% 的点用橙色模拟“活跃数据节点”
      var c = Math.random() < 0.03 ? hot : base;
      var dim = 0.55 + Math.random() * 0.45;
      colors[i * 3] = c.r * dim;
      colors[i * 3 + 1] = c.g * dim;
      colors[i * 3 + 2] = c.b * dim;
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    var mat = new THREE.PointsMaterial({
      size: 0.035,
      map: glowTexture,
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true
    });
    world.add(new THREE.Points(geo, mat));

    // 2) 内部线框结构
    var wire = new THREE.Mesh(
      new THREE.IcosahedronGeometry(GLOBE_R * 0.96, 2),
      new THREE.MeshBasicMaterial({
        color: 0x0a5fa8,
        wireframe: true,
        transparent: true,
        opacity: 0.16,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    world.add(wire);

    // 3) 大气辉光（Fresnel，背面渲染）
    var atmoMat = new THREE.ShaderMaterial({
      vertexShader: [
        "varying vec3 vNormal;",
        "void main() {",
        "  vNormal = normalize(normalMatrix * normal);",
        "  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);",
        "}"
      ].join("\n"),
      fragmentShader: [
        "varying vec3 vNormal;",
        "void main() {",
        "  float intensity = pow(0.62 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 2.6);",
        "  gl_FragColor = vec4(0.16, 0.62, 1.0, 1.0) * intensity;",
        "}"
      ].join("\n"),
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false
    });
    var atmo = new THREE.Mesh(new THREE.SphereGeometry(GLOBE_R * 1.28, 48, 48), atmoMat);
    world.add(atmo);

    // 4) 半透明实体内核（增加体积感）
    var core = new THREE.Mesh(
      new THREE.SphereGeometry(GLOBE_R * 0.92, 32, 32),
      new THREE.MeshBasicMaterial({
        color: 0x031c44,
        transparent: true,
        opacity: 0.55,
        depthWrite: false
      })
    );
    world.add(core);
  }

  function buildRings() {
    var configs = [
      { r: 1.34, tiltX: 0.0, tiltZ: 0.0, speed: 0.22, color: 0x00e4ff, op: 0.55 },
      { r: 1.52, tiltX: 0.6, tiltZ: 0.3, speed: -0.15, color: 0x2f8bff, op: 0.4 },
      { r: 1.72, tiltX: -0.4, tiltZ: 0.7, speed: 0.1, color: 0x7a5cff, op: 0.3 }
    ];
    for (var i = 0; i < configs.length; i++) {
      var cfg = configs[i];
      var ring = new THREE.Mesh(
        new THREE.TorusGeometry(cfg.r, 0.004, 8, 220),
        new THREE.MeshBasicMaterial({
          color: cfg.color,
          transparent: true,
          opacity: cfg.op,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      ring.rotation.x = Math.PI / 2 + cfg.tiltX;
      ring.rotation.z = cfg.tiltZ;
      ring.userData = { speed: cfg.speed, isRing: true };
      scene.add(ring);
      rings.push(ring);

      // 环上的轨道小球
      var orb = new THREE.Mesh(
        new THREE.SphereGeometry(0.022, 12, 12),
        new THREE.MeshBasicMaterial({ color: 0xbfffff })
      );
      orb.userData = {
        isRing: false,
        r: cfg.r,
        t: Math.random() * Math.PI * 2,
        speed: cfg.speed * 2.2,
        tiltX: cfg.tiltX,
        tiltZ: cfg.tiltZ
      };
      scene.add(orb);
      rings.push(orb);
    }
  }

  function buildGrid() {
    grid = new THREE.GridHelper(26, 52, 0x1e64c8, 0x123f80);
    grid.position.y = -2.1;
    grid.material.transparent = true;
    grid.material.opacity = 0.28;
    grid.material.depthWrite = false;
    scene.add(grid);
  }

  function buildArcs() {
    var ARC_COUNT = 16;
    var SEG = 100;          // 每条弧线采样点数
    var WINDOW = 0.22;      // 彗尾窗口（占弧长比例）
    var guard = 0;
    for (var i = 0; i < ARC_COUNT; i++) {
      var start = randomPointOnSphere(GLOBE_R * 1.01);
      var end = randomPointOnSphere(GLOBE_R * 1.01);
      var dist = start.distanceTo(end);
      if (dist < 0.5) { i--; guard++; if (guard > 100) break; continue; }  // 太近的重新采样

      var mid = start.clone().add(end).multiplyScalar(0.5);
      mid.normalize().multiplyScalar(GLOBE_R * (1.0 + dist * 0.35));
      var curve = new THREE.QuadraticBezierCurve3(start.clone(), mid, end.clone());
      var pts = curve.getPoints(SEG);

      var geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array((SEG + 1) * 3), 3));
      geo.setAttribute("color", new THREE.BufferAttribute(new Float32Array((SEG + 1) * 3), 3));
      var mat = new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      var line = new THREE.Line(geo, mat);
      world.add(line);

      // 起终点脉冲标记
      var ends = [start, end];
      for (var e = 0; e < ends.length; e++) {
        var sprite = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: glowTexture,
            color: e === 0 ? 0x00e4ff : 0xffb428,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false
          })
        );
        sprite.position.copy(ends[e]);
        sprite.scale.setScalar(0.07);
        world.add(sprite);
        pulses.push({ sprite: sprite, t: Math.random() * Math.PI * 2 });
      }

      arcs.push({
        pts: pts,
        line: line,
        t: Math.random(),                       // 当前进度
        speed: 0.12 + Math.random() * 0.22,     // 每秒推进
        window: WINDOW
      });
    }
  }

  // 更新一条飞线的可见窗口（彗尾）
  function updateArc(arc, delta) {
    var SEG = arc.pts.length - 1;
    var w = arc.window;

    arc.t += arc.speed * delta;
    if (arc.t > 1 + w) {
      arc.t = 0; // 循环播放
    }

    var head = arc.t;
    var tail = head - w;
    var posAttr = arc.line.geometry.attributes.position;
    var colAttr = arc.line.geometry.attributes.color;
    var pos = posAttr.array;
    var col = colAttr.array;

    for (var k = 0; k <= SEG; k++) {
      var f = k / SEG;                     // 0..1 沿弧位置
      var vis = 0;
      if (f >= tail && f <= head) {
        vis = 1 - (head - f) / w;          // 头部最亮，尾部渐隐
      }
      var p = arc.pts[k];
      pos[k * 3] = p.x;
      pos[k * 3 + 1] = p.y;
      pos[k * 3 + 2] = p.z;
      // 颜色：青色头部 -> 蓝色尾部；不可见段为黑色（加法混合下即透明）
      col[k * 3] = 0.15 * vis;
      col[k * 3 + 1] = 0.85 * vis;
      col[k * 3 + 2] = 1.0 * vis;
    }
    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
    arc.line.visible = head > 0 && tail < 1;
  }

  // ---------- 相机控制 ----------

  function bindControls(dom) {
    dom.addEventListener("pointerdown", function (e) {
      camState.dragging = true;
      camState.lastX = e.clientX;
      camState.lastY = e.clientY;
      try { dom.setPointerCapture(e.pointerId); } catch (err) { /* 忽略 */ }
    });
    dom.addEventListener("pointermove", function (e) {
      if (!camState.dragging) return;
      var dx = e.clientX - camState.lastX;
      var dy = e.clientY - camState.lastY;
      camState.lastX = e.clientX;
      camState.lastY = e.clientY;
      target.theta -= dx * 0.005;
      target.phi -= dy * 0.005;
      target.phi = Math.max(0.35, Math.min(Math.PI - 0.35, target.phi));
    });
    function endDrag(e) {
      camState.dragging = false;
      try { dom.releasePointerCapture(e.pointerId); } catch (err) { /* 忽略 */ }
    }
    dom.addEventListener("pointerup", endDrag);
    dom.addEventListener("pointercancel", endDrag);
    dom.addEventListener("wheel", function (e) {
      e.preventDefault();
      target.radius += e.deltaY * 0.0022;
      target.radius = Math.max(2.4, Math.min(8.5, target.radius));
    }, { passive: false });
  }

  function updateCamera(delta) {
    if (!camState.dragging) {
      target.theta += camState.autoSpeed * delta;
    }
    // 阻尼插值
    camState.theta += (target.theta - camState.theta) * Math.min(1, delta * 6);
    camState.phi += (target.phi - camState.phi) * Math.min(1, delta * 6);
    camState.radius += (target.radius - camState.radius) * Math.min(1, delta * 5);

    var r = camState.radius;
    camera.position.x = r * Math.sin(camState.phi) * Math.cos(camState.theta);
    camera.position.y = r * Math.cos(camState.phi);
    camera.position.z = r * Math.sin(camState.phi) * Math.sin(camState.theta);
    camera.lookAt(0, 0, 0);
  }

  // ---------- 初始化与主循环 ----------

  function onResize() {
    var w = window.innerWidth;
    var h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  }

  function init() {
    var canvas = document.getElementById("webgl");
    if (!canvas) {
      console.error("[Scene3D] canvas#webgl not found");
      return false;
    }

    try {
      renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: false });
    } catch (err) {
      console.error("[Scene3D] WebGL init failed:", err);
      return false;
    }

    renderer.setClearColor(0x020814, 1);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    if ("outputEncoding" in renderer) {
      renderer.outputEncoding = THREE.sRGBEncoding;
    }

    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x020814, 0.055);

    camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 200);

    glowTexture = createGlowTexture(0xffffff);

    // 灯光（粒子/线条主要是自发光材质，灯光用于内核体积感）
    scene.add(new THREE.AmbientLight(0x335577, 1.0));
    var pl = new THREE.PointLight(0x66ccff, 1.2, 30);
    pl.position.set(4, 5, 6);
    scene.add(pl);

    // 世界组（自转）
    world = new THREE.Group();
    scene.add(world);

    buildStars();
    buildGlobe();
    buildRings();
    buildGrid();
    buildArcs();

    clock = new THREE.Clock();
    bindControls(canvas);
    window.addEventListener("resize", onResize);

    animate();
    console.log("[Scene3D] initialized");
    return true;
  }

  function animate() {
    requestAnimationFrame(animate);
    var delta = Math.min(clock.getDelta(), 0.1);

    // 世界缓慢自转
    world.rotation.y += delta * 0.05;

    // 飞线推进
    for (var i = 0; i < arcs.length; i++) {
      updateArc(arcs[i], delta);
    }

    // 落点脉冲
    for (var j = 0; j < pulses.length; j++) {
      var pu = pulses[j];
      pu.t += delta * 2.4;
      var s = 0.055 + (Math.sin(pu.t) * 0.5 + 0.5) * 0.06;
      pu.sprite.scale.setScalar(s);
      pu.sprite.material.opacity = 0.55 + (Math.sin(pu.t) * 0.5 + 0.5) * 0.45;
    }

    // 光环旋转 / 轨道小球
    for (var k = 0; k < rings.length; k++) {
      var rg = rings[k];
      if (rg.userData.isRing) {
        rg.rotation.y += delta * rg.userData.speed;
      } else {
        var ud = rg.userData;
        ud.t += delta * ud.speed;
        var local = new THREE.Vector3(
          Math.cos(ud.t) * ud.r,
          0,
          Math.sin(ud.t) * ud.r
        );
        local.applyAxisAngle(new THREE.Vector3(1, 0, 0), ud.tiltX);
        local.applyAxisAngle(new THREE.Vector3(0, 0, 1), ud.tiltZ);
        rg.position.copy(local);
      }
    }

    // 网格微弱呼吸
    if (grid && grid.material) {
      grid.material.opacity = 0.22 + Math.sin(performance.now() * 0.0008) * 0.06;
    }

    updateCamera(delta);
    renderer.render(scene, camera);
  }

  return { init: init };
})();


