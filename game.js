(() => {
  "use strict";

  const data = window.GAME_DATA;
  const $ = (id) => document.getElementById(id);
  const canvas = $("world");
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x8fd4ff);
  scene.fog = new THREE.Fog(0x8fd4ff, 65, 150);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, .1, 220);
  const clock = new THREE.Clock();
  const keys = {};
  const npcs = [];
  const barriers = [];
  const zoneComplete = [false, false, false, false, false];
  let hero;
  let activeZone = 0;
  let mode = "menu";
  let score = 0;
  let keyCount = 0;
  let lives = 5;
  let soundEnabled = true;
  let audioContext = null;
  let yaw = 0;
  let pitch = -.18;
  let dragging = false;
  let dragX = 0;
  let dragY = 0;
  let dragDistance = 0;
  let joystickX = 0;
  let joystickY = 0;
  let joystickPointer = null;
  let lastStepAt = 0;
  let dialogueDone = null;
  let dialogueLines = [];
  let dialogueIndex = 0;
  let quizQuestions = [];
  let quizIndex = 0;
  let quizAttempts = 0;
  let quizType = "zone";
  let selectedAnswer = null;
  let sortAssigned = {};
  let algorithmPath = [];
  let currentQuestion = null;
  let finalStage = "gluk";

  scene.add(new THREE.HemisphereLight(0xffffff, 0x487ba3, 2.2));
  const sun = new THREE.DirectionalLight(0xffffff, 2.5);
  sun.position.set(25, 45, 20);
  scene.add(sun);

  function mat(color, roughness = .75) {
    return new THREE.MeshStandardMaterial({ color, roughness, metalness: .05 });
  }

  function mesh(geometry, material, x = 0, y = 0, z = 0) {
    const item = new THREE.Mesh(geometry, material);
    item.position.set(x, y, z);
    return item;
  }

  function addBox(group, size, position, color) {
    const item = mesh(new THREE.BoxGeometry(...size), mat(color), ...position);
    group.add(item);
    return item;
  }

  function addSphere(group, radius, position, color, detail = 12) {
    const item = mesh(new THREE.SphereGeometry(radius, detail, detail), mat(color), ...position);
    group.add(item);
    return item;
  }

  function addCylinder(group, radiusTop, radiusBottom, height, position, color, segments = 12) {
    const item = mesh(new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments), mat(color), ...position);
    group.add(item);
    return item;
  }

  function createWorld() {
    const ground = mesh(new THREE.BoxGeometry(120, .8, 150), mat(0x72c66a), 0, -.55, -54);
    scene.add(ground);
    const path = mesh(new THREE.BoxGeometry(9, .32, 126), mat(0xf3d18b), 0, -.06, -55);
    scene.add(path);

    data.zones.forEach((zone, i) => {
      const zoneGround = mesh(new THREE.BoxGeometry(24, .3, 19), mat(zone.color), 0, -.2, zone.position);
      scene.add(zoneGround);
      const sign = mesh(new THREE.BoxGeometry(3.2, 2.2, .35), mat(zone.accent), -5, 1.2, zone.position + 5);
      sign.rotation.y = .16;
      scene.add(sign);
      createDecorations(zone.position, zone.color, i);
      createNpc(zone, i);
    });

    [ -30, -50, -70, -90 ].forEach((z, i) => createBarrier(z, i));
    createHero();
    createCloud(12, 14, -25);
    createCloud(-14, 15, -70);
    createCloud(18, 12, -105);
    createCrystals();
  }

  function createDecorations(z, color, index) {
    for (let i = 0; i < 5; i++) {
      const side = i % 2 ? 1 : -1;
      const x = side * (7 + (i % 3) * 2);
      const zz = z + (i - 2) * 3;
      const trunk = mesh(new THREE.CylinderGeometry(.25, .35, 2.3, 8), mat(0x8c5523), x, 1, zz);
      const crown = mesh(new THREE.ConeGeometry(1.25, 2.7, 7), mat(index % 2 ? 0x38b678 : 0x5ed06d), x, 3, zz);
      scene.add(trunk, crown);
    }
    for (let i = 0; i < 3; i++) {
      const crystal = mesh(new THREE.OctahedronGeometry(.55), mat(i % 2 ? color : 0xffffff), (i - 1) * 2.3, .55, z + 6);
      scene.add(crystal);
    }
  }

  function createCloud(x, y, z) {
    const group = new THREE.Group();
    [0, 1.2, -1.1].forEach((dx, i) => addSphere(group, i === 1 ? 1.4 : 1.1, [dx, 0, 0], 0xffffff, 10));
    group.position.set(x, y, z);
    scene.add(group);
  }

  function createCrystals() {
    for (let i = 0; i < 10; i++) {
      const x = i % 2 ? 9 : -9;
      const z = -10 - i * 10;
      const crystal = mesh(new THREE.OctahedronGeometry(.8), mat(i % 2 ? 0x58e0ff : 0xff77aa), x, .5, z);
      crystal.rotation.z = i * .2;
      scene.add(crystal);
    }
  }

  function createHero() {
    hero = new THREE.Group();
    addCylinder(hero, .65, .8, 1.45, [0, 1.35, 0], 0x2979ff, 10);
    addSphere(hero, .62, [0, 2.55, 0], 0xffc48c, 12);
    addBox(hero, [.18, .18, .12], [-.25, 2.58, -.55], 0x19324d);
    addBox(hero, [.18, .18, .12], [.25, 2.58, -.55], 0x19324d);
    addBox(hero, [.15, 1.1, .15], [-.35, .38, 0], 0x19324d);
    addBox(hero, [.15, 1.1, .15], [.35, .38, 0], 0x19324d);
    addBox(hero, [.16, 1.25, .16], [-.85, 1.35, 0], 0xffc48c);
    addBox(hero, [.16, 1.25, .16], [.85, 1.35, 0], 0xffc48c);
    hero.position.set(0, 0, 4);
    hero.userData.legs = hero.children.slice(-4);
    scene.add(hero);
  }

  function createNpc(zone, index) {
    const group = new THREE.Group();
    const builders = [createRobot, createOwl, createTurtle, createCat, createShieldGuard];
    builders[index](group, zone);

    group.position.set(3.2, 0, zone.position);
    group.userData.zone = index;
    group.userData.baseY = 0;
    scene.add(group);
    npcs.push(group);
  }

  function createRobot(group, zone) {
    addBox(group, [1.55, 1.45, 1.15], [0, 1.25, 0], 0x4d83ff);
    addBox(group, [1.25, .95, 1.05], [0, 2.55, 0], 0x89d7ff);
    addBox(group, [.36, .26, .13], [-.33, 2.58, -.56], 0x19324d);
    addBox(group, [.36, .26, .13], [.33, 2.58, -.56], 0x19324d);
    addBox(group, [.55, .18, .16], [0, 2.23, -.58], 0x19324d);
    addCylinder(group, .08, .08, .65, [0, 3.45, 0], 0x19324d, 8);
    addSphere(group, .17, [0, 3.82, 0], 0xffd54f, 8);
    addBox(group, [.22, 1.25, .22], [-1.05, 1.35, 0], 0x2d68d3);
    addBox(group, [.22, 1.25, .22], [1.05, 1.35, 0], 0x2d68d3);
    addBox(group, [.42, .25, .42], [-1.05, .65, 0], 0x89d7ff);
    addBox(group, [.42, .25, .42], [1.05, .65, 0], 0x89d7ff);
    addBox(group, [.42, .65, .42], [-.48, .25, 0], 0x2d68d3);
    addBox(group, [.42, .65, .42], [.48, .25, 0], 0x2d68d3);
    addBox(group, [.65, .28, .85], [0, 1.25, -.66], zone.accent);
    addBox(group, [.28, .28, .12], [0, 1.25, -.82], 0x19324d);
  }

  function createOwl(group, zone) {
    const body = addSphere(group, 1.15, [0, 1.18, 0], 0x8f5524, 12);
    body.scale.set(1, 1.18, .82);
    const head = addSphere(group, .95, [0, 2.42, 0], 0xa96a35, 12);
    head.scale.set(1.08, .92, .9);
    addCone(group, .32, .72, [-.58, 3.25, 0], 0x6d3e23);
    addCone(group, .32, .72, [.58, 3.25, 0], 0x6d3e23);
    addSphere(group, .38, [-.34, 2.52, -.68], 0xffd54f, 10);
    addSphere(group, .38, [.34, 2.52, -.68], 0xffd54f, 10);
    addSphere(group, .16, [-.34, 2.52, -.92], 0x19324d, 8);
    addSphere(group, .16, [.34, 2.52, -.92], 0x19324d, 8);
    addCone(group, .22, .48, [0, 2.15, -.92], 0xff8a65).rotation.x = Math.PI / 2;
    const leftWing = addSphere(group, .48, [-1.02, 1.35, 0], 0x6d3e23, 10);
    const rightWing = addSphere(group, .48, [1.02, 1.35, 0], 0x6d3e23, 10);
    leftWing.scale.set(.55, 1.25, .5);
    rightWing.scale.set(.55, 1.25, .5);
    addBox(group, [.18, .65, .18], [-.38, .25, 0], 0xffd54f);
    addBox(group, [.18, .65, .18], [.38, .25, 0], 0xffd54f);
    addBox(group, [.75, .18, .5], [0, 1.2, -.92], zone.accent);
  }

  function createTurtle(group, zone) {
    const shell = addSphere(group, 1.25, [0, 1.12, .15], 0x3e9f61, 12);
    shell.scale.set(1.15, .72, 1);
    addSphere(group, 1.05, [0, 1.16, .2], 0x74d58c, 12).scale.set(1.02, .62, .92);
    addBox(group, [.55, .12, .55], [0, 1.82, .15], 0x2d7b4c);
    addBox(group, [.12, .12, .55], [-.55, 1.82, .15], 0x2d7b4c);
    addBox(group, [.12, .12, .55], [.55, 1.82, .15], 0x2d7b4c);
    addSphere(group, .62, [0, 2.15, -.72], 0x72c97f, 12).scale.set(1, .82, .88);
    addSphere(group, .13, [-.23, 2.24, -1.23], 0x19324d, 8);
    addSphere(group, .13, [.23, 2.24, -1.23], 0x19324d, 8);
    addSphere(group, .1, [0, 2.05, -1.34], 0x3d7c48, 8);
    addSphere(group, .42, [-.95, .62, -.42], 0x72c97f, 10).scale.set(1.2, .55, .8);
    addSphere(group, .42, [.95, .62, -.42], 0x72c97f, 10).scale.set(1.2, .55, .8);
    addSphere(group, .42, [-.75, .55, .75], 0x72c97f, 10).scale.set(1.2, .55, .8);
    addSphere(group, .42, [.75, .55, .75], 0x72c97f, 10).scale.set(1.2, .55, .8);
    addCone(group, .22, .55, [0, .86, 1.35], 0x72c97f).rotation.x = Math.PI / 2;
    addBox(group, [.8, .22, .45], [0, 1.25, -.96], zone.accent);
  }

  function createCat(group, zone) {
    const body = addSphere(group, .92, [0, 1.15, 0], 0xff8757, 12);
    body.scale.set(.9, 1.25, .75);
    const head = addSphere(group, .78, [0, 2.45, 0], 0xff9a57, 12);
    head.scale.set(1.08, .92, .88);
    addCone(group, .38, .75, [-.55, 3.18, 0], 0xff8757);
    addCone(group, .38, .75, [.55, 3.18, 0], 0xff8757);
    addSphere(group, .14, [-.28, 2.52, -.68], 0x19324d, 8);
    addSphere(group, .14, [.28, 2.52, -.68], 0x19324d, 8);
    addSphere(group, .12, [0, 2.28, -.75], 0xff6a75, 8);
    addBox(group, [.16, .74, .16], [-.48, .28, 0], 0xff8757);
    addBox(group, [.16, .74, .16], [.48, .28, 0], 0xff8757);
    addCylinder(group, .16, .16, 1.25, [1.05, 1.15, .35], 0xff8757, 8).rotation.z = -.55;
    addBox(group, [.72, .22, .42], [0, 1.25, -.72], zone.accent);
    addBox(group, [.52, .12, .12], [0, 2.1, -.78], 0xffffff);
  }

  function createShieldGuard(group, zone) {
    addCylinder(group, .78, .92, 1.55, [0, 1.2, 0], 0x526879, 10);
    addSphere(group, .72, [0, 2.5, 0], 0xffc48c, 12);
    addBox(group, [1.35, .38, 1.15], [0, 2.65, 0], 0x7189a3);
    addBox(group, [.18, .18, .13], [-.26, 2.56, -.65], 0x19324d);
    addBox(group, [.18, .18, .13], [.26, 2.56, -.65], 0x19324d);
    addBox(group, [.18, 1.25, .18], [-.92, 1.35, 0], 0x526879);
    addBox(group, [.18, 1.25, .18], [.92, 1.35, 0], 0x526879);
    addBox(group, [.38, .7, .38], [-.42, .32, 0], 0x526879);
    addBox(group, [.38, .7, .38], [.42, .32, 0], 0x526879);
    addBox(group, [1.55, 1.75, .26], [-1.05, 1.35, -.65], 0xb9d8ff);
    addBox(group, [.68, .68, .16], [-1.05, 1.35, -.82], zone.accent);
    addBox(group, [.16, .16, .16], [-1.05, 1.35, -.92], 0x19324d);
    addCylinder(group, .12, .12, 1.45, [1.02, 1.2, -.15], 0x526879, 8);
    addCone(group, .28, .55, [1.02, 2.05, -.15], 0xffd54f).rotation.x = Math.PI;
  }

  function addCone(group, radius, height, position, color) {
    const item = mesh(new THREE.ConeGeometry(radius, height, 8), mat(color), ...position);
    item.rotation.z = position[0] < 0 ? -.25 : .25;
    group.add(item);
    return item;
  }

  function createBarrier(z, index) {
    const group = new THREE.Group();
    addBox(group, [.55, 3.2, .55], [-4.2, 1.6, 0], 0x526879);
    addBox(group, [.55, 3.2, .55], [4.2, 1.6, 0], 0x526879);
    addBox(group, [8.9, 1.15, .45], [0, 2.05, 0], 0xff5d73);
    addBox(group, [1.25, 1.25, .7], [0, 2.05, -.5], 0xffd54f);
    group.position.set(0, 0, z);
    group.userData.index = index;
    scene.add(group);
    barriers.push(group);
  }

  function updateCamera() {
    const target = hero.position.clone().add(new THREE.Vector3(0, 1.8, 0));
    const distance = 11;
    const horizontal = distance * Math.cos(pitch);
    camera.position.set(
      target.x + Math.sin(yaw) * horizontal,
      target.y + 2.2 + Math.sin(pitch) * distance,
      target.z + Math.cos(yaw) * horizontal
    );
    camera.lookAt(target);
  }

  function updateMovement(delta) {
    if (mode !== "playing") return;
    let forward = 0, right = 0;
    if (keys.KeyW || keys.ArrowUp) forward += 1;
    if (keys.KeyS || keys.ArrowDown) forward -= 1;
    if (keys.KeyD || keys.ArrowRight) right += 1;
    if (keys.KeyA || keys.ArrowLeft) right -= 1;
    forward += -joystickY;
    right += joystickX;
    if (!forward && !right) return;

    const speed = 8.2 * delta;
    const f = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    const r = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    const move = f.multiplyScalar(forward).add(r.multiplyScalar(right)).normalize().multiplyScalar(speed);
    const nextZ = hero.position.z + move.z;

    for (let i = 0; i < barriers.length; i++) {
      if (i >= activeZone) {
        const bz = barriers[i].position.z;
        if (hero.position.z > bz + 1.2 && nextZ < bz + 1.2) {
          move.z = 0;
        }
      }
    }

    hero.position.add(move);
    hero.position.x = THREE.MathUtils.clamp(hero.position.x, -8.5, 8.5);
    hero.position.z = THREE.MathUtils.clamp(hero.position.z, -114, 8);
    const angle = Math.atan2(move.x, -move.z);
    if (Math.abs(move.x) + Math.abs(move.z) > .001) hero.rotation.y = angle;
    const now = performance.now();
    if (now - lastStepAt > 320) {
      playStep();
      lastStepAt = now;
    }
  }

  function nearNpc() {
    if (activeZone >= npcs.length) return null;
    const npc = npcs[activeZone];
    if (npc.position.distanceTo(hero.position) < 7) return npc;
    return null;
  }

  function tryTalk() {
    if (mode !== "playing") return;
    const npc = nearNpc();
    if (!npc) {
      showToast("Подойди ближе к учителю!");
      return;
    }
    startDialogue(npcs.indexOf(npc));
  }

  function startDialogue(index) {
    mode = "dialogue";
    $("prompt").classList.add("hidden");
    const zone = data.zones[index];
    dialogueLines = zone.explanation.slice();
    dialogueIndex = 0;
    dialogueDone = () => startQuiz(zone.questions, "zone");
    $("dialogueName").textContent = `${zone.name} — ${zone.topic}`;
    $("dialogueAvatar").textContent = zone.avatar;
    showDialogueLine();
    $("dialogue").classList.remove("hidden");
  }

  function showDialogueLine() {
    $("dialogueText").textContent = dialogueLines[dialogueIndex];
    $("dialogueButton").textContent = dialogueIndex === dialogueLines.length - 1 ? "Начать задание" : "Далее";
  }

  function handleDialogueNext() {
    if (dialogueIndex < dialogueLines.length - 1) {
      dialogueIndex++;
      showDialogueLine();
    } else {
      $("dialogue").classList.add("hidden");
      dialogueDone();
    }
  }

  function startQuiz(questions, type) {
    mode = "quiz";
    quizQuestions = questions;
    quizIndex = 0;
    quizType = type;
    $("quiz").classList.remove("hidden");
    renderQuestion();
  }

  function renderQuestion() {
    currentQuestion = quizQuestions[quizIndex];
    quizAttempts = 0;
    selectedAnswer = null;
    sortAssigned = {};
    algorithmPath = [];
    $("quizProgress").textContent = `Задание ${quizIndex + 1}/${quizQuestions.length}`;
    $("quizAttempts").textContent = "Попытка 1";
    $("quizQuestion").textContent = currentQuestion.question;
    $("hint").classList.add("hidden");
    $("quizCheck").classList.add("hidden");
    const content = $("quizContent");
    content.innerHTML = "";

    if (currentQuestion.type === "choice" || currentQuestion.type === "odd") {
      renderChoices(content);
    } else if (currentQuestion.type === "sort") {
      renderSort(content);
    } else if (currentQuestion.type === "algorithm") {
      renderAlgorithm(content);
    }
  }

  function renderChoices(container) {
    const answers = document.createElement("div");
    answers.className = "answers";
    currentQuestion.options.forEach((option) => {
      const btn = document.createElement("button");
      btn.className = "answer";
      btn.textContent = option;
      btn.onclick = () => {
        selectedAnswer = option;
        answers.querySelectorAll(".answer").forEach((b) => b.classList.remove("selected"));
        btn.classList.add("selected");
        $("quizCheck").classList.remove("hidden");
      };
      answers.appendChild(btn);
    });
    container.appendChild(answers);
  }

  function renderSort(container) {
    const board = document.createElement("div");
    board.className = "sort-board";
    const items = document.createElement("div");
    items.className = "sort-items";
    items.dataset.group = "items";
    currentQuestion.items.forEach((item) => {
      const el = document.createElement("div");
      el.className = "sort-item";
      el.draggable = true;
      el.dataset.item = item;
      el.textContent = item;
      el.addEventListener("dragstart", (ev) => ev.dataTransfer.setData("text/plain", item));
      items.appendChild(el);
    });
    const groups = document.createElement("div");
    groups.className = "sort-board";
    currentQuestion.groups.forEach((groupName) => {
      const group = document.createElement("div");
      group.className = "sort-group";
      group.dataset.group = groupName;
      group.innerHTML = `<h3>${groupName}</h3>`;
      group.addEventListener("dragover", (ev) => { ev.preventDefault(); group.classList.add("over"); });
      group.addEventListener("dragleave", () => group.classList.remove("over"));
      group.addEventListener("drop", (ev) => {
        ev.preventDefault();
        group.classList.remove("over");
        const item = ev.dataTransfer.getData("text/plain");
        assignSort(item, groupName);
      });
      groups.appendChild(group);
    });
    board.append(items, groups);
    container.appendChild(board);
    $("quizCheck").classList.remove("hidden");
  }

  function assignSort(item, groupName) {
    sortAssigned[item] = groupName;
    document.querySelectorAll(".sort-item").forEach((el) => {
      if (el.dataset.item === item) {
        const target = document.querySelector(`.sort-group[data-group="${groupName}"]`);
        target.appendChild(el);
      }
    });
  }

  function renderAlgorithm(container) {
    const board = document.createElement("div");
    board.className = "algorithm-board";
    const bank = document.createElement("div");
    bank.className = "command-bank";
    currentQuestion.commands.forEach((command) => {
      const btn = document.createElement("button");
      btn.className = "command";
      btn.textContent = command;
      btn.onclick = () => { algorithmPath.push(command); renderAlgorithmPath(); };
      bank.appendChild(btn);
    });
    const label = document.createElement("div");
    label.className = "path-label";
    label.textContent = "Путь робота:";
    const path = document.createElement("div");
    path.className = "command-path";
    path.id = "commandPath";
    const clear = document.createElement("button");
    clear.className = "secondary";
    clear.textContent = "Очистить путь";
    clear.onclick = () => { algorithmPath = []; renderAlgorithmPath(); };
    board.append(bank, label, path, clear);
    container.appendChild(board);
    $("quizCheck").classList.remove("hidden");
  }

  function renderAlgorithmPath() {
    const path = $("commandPath");
    path.innerHTML = "";
    algorithmPath.forEach((command, i) => {
      const btn = document.createElement("button");
      btn.className = "command";
      btn.textContent = command;
      btn.onclick = () => { algorithmPath.splice(i, 1); renderAlgorithmPath(); };
      path.appendChild(btn);
    });
  }

  function checkQuiz() {
    let correct = false;
    if (currentQuestion.type === "choice" || currentQuestion.type === "odd") {
      correct = selectedAnswer === currentQuestion.answer;
    } else if (currentQuestion.type === "sort") {
      correct = currentQuestion.items.every((item) => {
        const key = currentQuestion.correct[item] ? item : item.split(".")[0];
        return sortAssigned[item] === currentQuestion.correct[key];
      });
    } else if (currentQuestion.type === "algorithm") {
      correct = algorithmPath.length === currentQuestion.expected.length &&
        algorithmPath.every((value, i) => value === currentQuestion.expected[i]);
    }

    if (correct) {
      const points = quizAttempts === 0 ? 10 : 5;
      score += points;
      updateHud();
      playSound("correct");
      showToast(`Верно! +${points} баллов`);
      finishQuestion(true);
    } else {
      playSound("error");
      lives--;
      updateHud();
      if (lives <= 0) {
        showToast("Жизни закончились!");
        finishQuestion(false, true);
        return;
      }
      if (quizAttempts === 0) {
        quizAttempts = 1;
        $("quizAttempts").textContent = "Попытка 2";
        $("hint").textContent = `Подсказка: ${currentQuestion.hint}`;
        $("hint").classList.remove("hidden");
        showToast("Попробуй ещё раз!");
      } else {
        showToast("Правильный ответ: " + (currentQuestion.answer || currentQuestion.expected?.join(" ") || "проверь ещё раз"));
        finishQuestion(false);
      }
    }
  }

  function finishQuestion(correct, returnToStart = false) {
    mode = "transition";
    $("quizCheck").classList.add("hidden");
    setTimeout(() => {
      if (returnToStart) {
        resetToStart();
        return;
      }
      quizIndex++;
      if (quizIndex < quizQuestions.length) {
        mode = "quiz";
        renderQuestion();
      } else {
        $("quiz").classList.add("hidden");
        if (quizType === "zone") finishZone();
        else finishFinalQuiz();
      }
    }, correct ? 850 : 1150);
  }

  function finishZone() {
    const zone = data.zones[activeZone];
    zoneComplete[activeZone] = true;
    keyCount++;
    updateHud();
    playSound("key");
    $("keyTitle").textContent = "Часть ключа получена!";
    $("keyText").textContent = `${zone.name}: тема «${zone.topic}» пройдена!`;
    $("keyScene").classList.remove("hidden");
    setTimeout(() => {
      $("keyScene").classList.add("hidden");
      if (activeZone < barriers.length) {
        barriers[activeZone].visible = false;
      }
      activeZone++;
      if (activeZone < data.zones.length) {
        mode = "playing";
        showToast(`Открыта зона ${activeZone + 1}!`);
      } else {
        startFinal();
      }
    }, 2300);
  }

  function startFinal() {
    mode = "final";
    finalStage = "gluk";
    $("final").classList.remove("hidden");
    $("finalArt").textContent = "👾";
    $("finalTitle").textContent = "Вирус Глюк";
    $("finalText").textContent = "Ты собрал все пять частей Главного Ключа! Глюк хочет проверить твои знания по всей Цифровой стране.";
    $("finalButton").textContent = "Начать финальную викторину";
    $("finalStars").classList.add("hidden");
    $("finalScore").classList.add("hidden");
  }

  function handleFinalButton() {
    if (finalStage === "gluk") {
      $("final").classList.add("hidden");
      startQuiz(data.finalQuestions, "final");
    } else {
      location.reload();
    }
  }

  function finishFinalQuiz() {
    mode = "final";
    finalStage = "victory";
    $("final").classList.remove("hidden");
    $("finalArt").textContent = "🎉";
    $("finalTitle").textContent = "Страна спасена!";
    $("finalText").textContent = "Главный Ключ восстановлен. Глюк побеждён, а жители Цифровой страны снова могут учиться и творить!";
    $("finalButton").textContent = "Играть снова";
    $("finalScore").textContent = `Итоговые баллы: ${score}`;
    $("finalScore").classList.remove("hidden");
    const stars = score >= 220 ? 3 : score >= 170 ? 2 : 1;
    $("finalStars").textContent = "⭐".repeat(stars) + "☆".repeat(3 - stars);
    $("finalStars").classList.remove("hidden");
    playSound("key");
  }

  function updateHud() {
    $("score").textContent = score;
    $("keyCount").textContent = `${keyCount}/5`;
    $("lives").textContent = lives;
  }

  function resetToStart() {
    score = 0;
    keyCount = 0;
    lives = 5;
    activeZone = 0;
    zoneComplete.fill(false);
    hero.position.set(0, 0, 4);
    hero.rotation.set(0, 0, 0);
    yaw = 0;
    pitch = -.18;
    barriers.forEach((barrier) => { barrier.visible = true; });
    npcs.forEach((npc, index) => {
      npc.position.set(3.2, 0, data.zones[index].position);
      npc.rotation.set(0, 0, 0);
    });
    Object.keys(keys).forEach((key) => { keys[key] = false; });
    resetJoystick();
    updateHud();
    $("quiz").classList.add("hidden");
    $("dialogue").classList.add("hidden");
    $("keyScene").classList.add("hidden");
    $("final").classList.add("hidden");
    $("intro").classList.add("hidden");
    $("hud").classList.add("hidden");
    $("prompt").classList.add("hidden");
    $("mobileControls").classList.add("hidden");
    $("menu").classList.remove("hidden");
    mode = "menu";
  }

  function updatePromptText() {
    const mobile = window.matchMedia("(pointer: coarse), (max-width: 650px)").matches;
    $("prompt").innerHTML = mobile
      ? "Нажми <b>💬</b>, чтобы поговорить"
      : "Нажми <b>E</b> или кликни, чтобы поговорить";
  }

  function showToast(text) {
    const toast = $("toast");
    toast.textContent = text;
    toast.classList.remove("hidden");
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => toast.classList.add("hidden"), 1400);
  }

  function playSound(type) {
    if (!soundEnabled) return;
    audioContext ||= new (window.AudioContext || window.webkitAudioContext)();
    const now = audioContext.currentTime;
    const gain = audioContext.createGain();
    gain.connect(audioContext.destination);
    const osc = audioContext.createOscillator();
    osc.connect(gain);
    const notes = type === "correct" ? [520, 680] : type === "key" ? [440, 660, 880] : [180, 130];
    notes.forEach((freq, i) => {
      osc.frequency.setValueAtTime(freq, now + i * .12);
    });
    gain.gain.setValueAtTime(.08, now);
    gain.gain.exponentialRampToValueAtTime(.001, now + .52);
    osc.start(now);
    osc.stop(now + .55);
  }

  function playStep() {
    if (!soundEnabled) return;
    audioContext ||= new (window.AudioContext || window.webkitAudioContext)();
    if (audioContext.state === "suspended") audioContext.resume();
    const now = audioContext.currentTime;
    const osc = audioContext.createOscillator();
    const gain = audioContext.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(105, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + .07);
    gain.gain.setValueAtTime(.045, now);
    gain.gain.exponentialRampToValueAtTime(.001, now + .09);
    osc.connect(gain);
    gain.connect(audioContext.destination);
    osc.start(now);
    osc.stop(now + .1);
  }

  function toggleSound() {
    soundEnabled = !soundEnabled;
    const text = soundEnabled ? "🔊 Звук вкл." : "🔇 Звук выкл.";
    document.querySelector('[data-action="sound"]').textContent = text;
    $("hudSound").textContent = soundEnabled ? "🔊" : "🔇";
  }

  function showIntro() {
    mode = "intro";
    $("menu").classList.add("hidden");
    $("intro").classList.remove("hidden");
    let slide = 0;
    function renderSlide() {
      const item = data.intro[slide];
      $("introArt").textContent = item.art;
      $("introTitle").textContent = item.title;
      $("introText").textContent = item.text;
      $("introDots").innerHTML = data.intro.map((_, i) => `<span class="dot ${i === slide ? "active" : ""}"></span>`).join("");
      $("introNext").textContent = slide === data.intro.length - 1 ? "Начать игру" : "Далее";
    }
    renderSlide();
    $("introNext").onclick = () => {
      if (slide < data.intro.length - 1) {
        slide++;
        renderSlide();
      } else {
        $("intro").classList.add("hidden");
        $("hud").classList.remove("hidden");
        mode = "playing";
      }
    };
  }

  function resetJoystick() {
    joystickX = 0;
    joystickY = 0;
    joystickPointer = null;
    if ($("joystickKnob")) $("joystickKnob").style.transform = "translate(0, 0)";
  }

  function handleMenuAction(action) {
    if (action === "play") showIntro();
    if (action === "how") {
      $("menu").classList.add("hidden");
      $("how").classList.remove("hidden");
    }

    if (action === "sound") toggleSound();
    if (action === "closeHow") {
      $("how").classList.add("hidden");
      $("menu").classList.remove("hidden");
    }
  }

  function animate() {
    requestAnimationFrame(animate);
    const delta = Math.min(clock.getDelta(), .04);
    updateMovement(delta);
    $("mobileControls").classList.toggle("hidden", mode !== "playing");
    updateCamera();
    npcs.forEach((npc, i) => {
      const distance = npc.position.distanceTo(hero.position);
      if (mode === "playing" && i === activeZone && distance > 7 && distance < 18) {
        npc.position.x += (hero.position.x - npc.position.x) * delta * .8;
        npc.position.z += (hero.position.z - npc.position.z) * delta * .8;
      }
      npc.position.y = Math.sin(performance.now() * .002 + i) * .08;
      npc.rotation.y = Math.sin(performance.now() * .001 + i) * .12;
    });
    if (hero && mode === "playing") {
      const npc = nearNpc();
      $("prompt").classList.toggle("hidden", !npc);
    }
    renderer.render(scene, camera);
  }

  document.querySelectorAll("[data-action]").forEach((button) => {
    button.addEventListener("click", () => handleMenuAction(button.dataset.action));
  });
  $("dialogueButton").onclick = handleDialogueNext;
  $("quizCheck").onclick = checkQuiz;
  $("finalButton").onclick = handleFinalButton;
  $("hudSound").onclick = toggleSound;
  $("mobileTalk").onclick = tryTalk;

  window.addEventListener("keydown", (ev) => {
    keys[ev.code] = true;
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(ev.code)) ev.preventDefault();
    if (ev.code === "KeyE" && mode === "playing") tryTalk();
  });
  window.addEventListener("keyup", (ev) => { keys[ev.code] = false; });

  canvas.addEventListener("pointerdown", (ev) => {
    if (mode !== "playing") return;
    dragging = true;
    dragDistance = 0;
    dragX = ev.clientX;
    dragY = ev.clientY;
    canvas.classList.add("dragging");
    canvas.setPointerCapture(ev.pointerId);
  });
  canvas.addEventListener("pointermove", (ev) => {
    if (!dragging) return;
    const dx = ev.clientX - dragX;
    const dy = ev.clientY - dragY;
    dragDistance += Math.abs(dx) + Math.abs(dy);
    yaw -= dx * .008;
    pitch = THREE.MathUtils.clamp(pitch - dy * .004, -.55, .25);
    dragX = ev.clientX;
    dragY = ev.clientY;
  });
  canvas.addEventListener("pointerup", (ev) => {
    if (!dragging) return;
    dragging = false;
    canvas.classList.remove("dragging");
    if (dragDistance < 7) tryTalk();
    canvas.releasePointerCapture(ev.pointerId);
  });

  const joystick = $("joystick");
  const joystickKnob = $("joystickKnob");
  function updateJoystick(ev) {
    const rect = joystick.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const maxDistance = rect.width * .34;
    let dx = ev.clientX - centerX;
    let dy = ev.clientY - centerY;
    const distance = Math.hypot(dx, dy);
    if (distance > maxDistance) {
      dx = dx / distance * maxDistance;
      dy = dy / distance * maxDistance;
    }
    joystickX = dx / maxDistance;
    joystickY = dy / maxDistance;
    joystickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
  }
  joystick.addEventListener("lostpointercapture", resetJoystick);
  joystick.addEventListener("pointerdown", (ev) => {
    if (mode !== "playing") return;
    joystickPointer = ev.pointerId;
    joystick.setPointerCapture(ev.pointerId);
    updateJoystick(ev);
  });
  joystick.addEventListener("pointermove", (ev) => {
    if (joystickPointer === ev.pointerId) updateJoystick(ev);
  });
  joystick.addEventListener("pointerup", (ev) => {
    if (joystickPointer === ev.pointerId) resetJoystick();
  });
  joystick.addEventListener("pointercancel", resetJoystick);

  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    updatePromptText();
  });

  updatePromptText();
  updateHud();
  createWorld();
  updateCamera();
  animate();
})();
