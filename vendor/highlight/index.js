// Entry point for the vendored highlight.js bundle (built by vendor/vendor.mjs).
// Registers only the languages this site uses, so auto-detection behaves the same
// as the previous custom 11.9.0 build that lived in libs/highlight.
import hljs from 'highlight.js/lib/core';
import apache from 'highlight.js/lib/languages/apache';
import bash from 'highlight.js/lib/languages/bash';
import c from 'highlight.js/lib/languages/c';
import cpp from 'highlight.js/lib/languages/cpp';
import csharp from 'highlight.js/lib/languages/csharp';
import css from 'highlight.js/lib/languages/css';
import ini from 'highlight.js/lib/languages/ini';
import java from 'highlight.js/lib/languages/java';
import javascript from 'highlight.js/lib/languages/javascript';
import json from 'highlight.js/lib/languages/json';
import kotlin from 'highlight.js/lib/languages/kotlin';
import less from 'highlight.js/lib/languages/less';
import markdown from 'highlight.js/lib/languages/markdown';
import php from 'highlight.js/lib/languages/php';
import plaintext from 'highlight.js/lib/languages/plaintext';
import properties from 'highlight.js/lib/languages/properties';
import python from 'highlight.js/lib/languages/python';
import scss from 'highlight.js/lib/languages/scss';
import sql from 'highlight.js/lib/languages/sql';
import typescript from 'highlight.js/lib/languages/typescript';
import xml from 'highlight.js/lib/languages/xml';
import yaml from 'highlight.js/lib/languages/yaml';

Object.entries({
  apache,
  bash,
  c,
  cpp,
  csharp,
  css,
  ini,
  java,
  javascript,
  json,
  kotlin,
  less,
  markdown,
  php,
  plaintext,
  properties,
  python,
  scss,
  sql,
  typescript,
  xml,
  yaml,
}).forEach(([name, lang]) => hljs.registerLanguage(name, lang));

export default hljs;
