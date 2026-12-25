"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

const {
  EFORGE_DESKTOP_IDENTITY,
  initializeEforgeDesktopIdentity,
  isEforgeDesktopPackage,
  resolveEforgePortableRoot,
} = require("./eforge-desktop-identity.cjs");

const WINDOWS_PATHS = path.win32;

function createTempRoot(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "eforge-desktop-identity-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return root;
}

function fakeApp(exePath, calls) {
  return {
    getPath(name) {
      calls.push(["getPath", name]);
      if (name === "exe") return exePath;
      throw new Error(`unexpected app.getPath(${name})`);
    },
    setName(name) {
      calls.push(["setName", name]);
    },
    setPath(name, value) {
      calls.push(["setPath", name, value]);
    },
  };
}

test("eforge 桌面版身份常量：品牌与便携目录名", () => {
  assert.equal(EFORGE_DESKTOP_IDENTITY.editionId, "eforge-v1");
  assert.equal(EFORGE_DESKTOP_IDENTITY.appId, "com.panxian.eforge");
  assert.equal(EFORGE_DESKTOP_IDENTITY.appUserModelId, "com.panxian.eforge");
  assert.equal(EFORGE_DESKTOP_IDENTITY.productName, "集成工造");
  assert.equal(EFORGE_DESKTOP_IDENTITY.userDataDirectoryName, "data");
  assert.ok(Object.isFrozen(EFORGE_DESKTOP_IDENTITY));
});

test("便携根目录：PORTABLE_EXECUTABLE_DIR 优先于 exe 所在目录", () => {
  const exePath = WINDOWS_PATHS.join("E:\\Eforge", "集成工造.exe");
  const portableRoot = resolveEforgePortableRoot({
    exePath,
    env: { PORTABLE_EXECUTABLE_DIR: "E:\\PortableRoot" },
    pathModule: WINDOWS_PATHS,
  });
  assert.equal(portableRoot, "E:\\PortableRoot");

  const fallback = resolveEforgePortableRoot({
    exePath,
    env: {},
    pathModule: WINDOWS_PATHS,
  });
  assert.equal(fallback, "E:\\Eforge");
});

test("便携根目录：无效环境变量回退到 exe 目录，非绝对 exe 路径报错", () => {
  const exePath = WINDOWS_PATHS.join("E:\\Eforge", "集成工造.exe");
  assert.equal(
    resolveEforgePortableRoot({
      exePath,
      env: { PORTABLE_EXECUTABLE_DIR: "relative\\dir" },
      pathModule: WINDOWS_PATHS,
    }),
    "E:\\Eforge",
  );
  assert.equal(
    resolveEforgePortableRoot({ exePath, env: {}, pathModule: WINDOWS_PATHS }),
    "E:\\Eforge",
  );
  assert.throws(
    () => resolveEforgePortableRoot({ exePath: "集成工造.exe", env: {}, pathModule: WINDOWS_PATHS }),
    /无法解析 exe 路径/,
  );
});

test("初始化身份：userData/sessionData/logs 全指到 portableRoot/data，不触碰 C 盘", (t) => {
  const tempRoot = createTempRoot(t);
  const portableRoot = path.join(tempRoot, "portable");
  fs.mkdirSync(portableRoot, { recursive: true });
  const exePath = path.join(portableRoot, "集成工造.exe");
  fs.writeFileSync(exePath, "exe");
  const calls = [];
  const app = fakeApp(exePath, calls);

  const identity = initializeEforgeDesktopIdentity({ app, env: {}, fileSystem: fs, pathModule: path });

  const dataRoot = path.join(portableRoot, "data");
  assert.equal(identity.userDataPath, dataRoot);
  assert.equal(identity.sessionDataPath, path.join(dataRoot, "session"));
  assert.equal(identity.logsPath, path.join(dataRoot, "logs"));
  assert.equal(identity.userDataDirectoryName, "data");
  assert.equal(identity.portableRoot, portableRoot);
  assert.ok(Object.isFrozen(identity));
  // 三个目录真实存在
  for (const dir of [dataRoot, identity.sessionDataPath, identity.logsPath]) {
    assert.ok(fs.statSync(dir).isDirectory(), `${dir} 应为目录`);
  }
  assert.deepEqual(
    calls.filter(([kind]) => kind !== "getPath"),
    [
      ["setName", "集成工造"],
      ["setPath", "userData", dataRoot],
      ["setPath", "sessionData", identity.sessionDataPath],
      ["setPath", "logs", identity.logsPath],
    ],
  );
  // 不写 C 盘用户目录：userDataPath 不以 appData 目录为根
  assert.equal(path.relative(portableRoot, identity.userDataPath), "data");
});

test("初始化身份：PORTABLE_EXECUTABLE_DIR 覆盖 exe 目录", (t) => {
  const tempRoot = createTempRoot(t);
  const exeRoot = path.join(tempRoot, "app");
  const portableRoot = path.join(tempRoot, "portable");
  fs.mkdirSync(exeRoot, { recursive: true });
  const exePath = path.join(exeRoot, "集成工造.exe");
  fs.writeFileSync(exePath, "exe");
  const calls = [];
  const identity = initializeEforgeDesktopIdentity({
    app: fakeApp(exePath, calls),
    env: { PORTABLE_EXECUTABLE_DIR: portableRoot },
    fileSystem: fs,
    pathModule: path,
  });
  assert.equal(identity.portableRoot, portableRoot);
  assert.equal(identity.userDataPath, path.join(portableRoot, "data"));
  assert.ok(fs.existsSync(path.join(portableRoot, "data", "session")));
});

test("初始化身份：数据目录是符号链接时拒绝（防数据被重定向到别处）", (t) => {
  const tempRoot = createTempRoot(t);
  const portableRoot = path.join(tempRoot, "portable");
  const elsewhere = path.join(tempRoot, "elsewhere");
  fs.mkdirSync(portableRoot, { recursive: true });
  fs.mkdirSync(elsewhere, { recursive: true });
  const exePath = path.join(portableRoot, "集成工造.exe");
  fs.writeFileSync(exePath, "exe");
  // Windows 目录联接（junction）与符号链接等价，统一用 junction 适配无管理员权限的 Windows
  fs.symlinkSync(elsewhere, path.join(portableRoot, "data"), "junction");
  const calls = [];
  assert.throws(
    () => initializeEforgeDesktopIdentity({
      app: fakeApp(exePath, calls),
      env: {},
      fileSystem: fs,
      pathModule: path,
    }),
    /不能是符号链接/,
  );
  assert.equal(
    calls.filter(([kind]) => kind !== "getPath").length,
    0,
    "目录校验失败时不得调用 app.setPath",
  );
});

test("初始化身份：缺少 Electron app API 直接拒绝", () => {
  assert.throws(() => initializeEforgeDesktopIdentity({ app: {} }), /Electron app identity API/);
  assert.throws(() => initializeEforgeDesktopIdentity(), /Electron app identity API/);
});

test("isEforgeDesktopPackage 仅认 eforge-v1", () => {
  assert.equal(isEforgeDesktopPackage({ desktopEditionId: "eforge-v1" }), true);
  assert.equal(isEforgeDesktopPackage({ desktopEditionId: "stable-v1" }), false);
  assert.equal(isEforgeDesktopPackage({ desktopEditionId: "windows-performance-development-v1" }), false);
  assert.equal(isEforgeDesktopPackage({}), false);
  assert.equal(isEforgeDesktopPackage(null), false);
});
