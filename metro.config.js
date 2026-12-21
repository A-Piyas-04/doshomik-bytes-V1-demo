// Learn more https://docs.expo.dev/guides/customizing-metro
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// three is ESM-only from r18x on. Its CommonJS entry (build/three.cjs), which
// Metro picks for `require('three')` (React Three Fiber's native build does
// that), first calls `process.emitWarning`, which React Native does not have,
// so the app crashed on start. Every request for `three` goes straight to the
// ES module instead: one copy of three, and no Node-only call.
// require.resolve gives the .cjs path (Node's `require` condition); the ES
// module sits next to it.
const threeModule = path.join(path.dirname(require.resolve('three')), 'three.module.js');

const upstreamResolve = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === 'three') {
    return { type: 'sourceFile', filePath: threeModule };
  }
  return (upstreamResolve ?? context.resolveRequest)(context, moduleName, platform);
};

module.exports = config;
