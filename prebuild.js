// prebuild.js

const fs = require('fs');
const path = require('path');

// Paths to source and destination files
const sourceJS = path.resolve(__dirname, 'node_modules/futterman.js/dist/futterman.min.js');
const destinationJS = path.resolve(__dirname, 'src/content/futterman.min.js');
const sourceMap = path.resolve(__dirname, 'node_modules/futterman.js/dist/futterman.min.js.map');
const destinationMap = path.resolve(__dirname, 'src/content/futterman.min.js.map');

// Copy futterman.min.js
fs.copyFile(sourceJS, destinationJS, (err) => {
  if (err) throw err;
  console.log('futterman.min.js was copied to src/content');
});

// Copy futterman.min.js.map
fs.copyFile(sourceMap, destinationMap, (err) => {
  if (err) throw err;
  console.log('futterman.min.js.map was copied to src/content');
});