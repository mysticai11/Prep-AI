const { getDefaultConfig } = require('expo/metro-config');
const path = require('node:path');

const config = getDefaultConfig(__dirname);

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const existingBlockList = config.resolver.blockList
  ? Array.isArray(config.resolver.blockList)
    ? config.resolver.blockList
    : [config.resolver.blockList]
  : [];

const excludedDirs = ['_upgrade_kit', 'kuon-feed'].map(
  (dir) => new RegExp(`^${escapeRegex(path.resolve(__dirname, dir))}[\\\\/].*$`),
);

config.resolver.blockList = [...existingBlockList, ...excludedDirs];

module.exports = config;
