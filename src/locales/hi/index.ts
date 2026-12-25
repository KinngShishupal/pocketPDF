import app from './app';
import components from './components';
import edit from './edit';
import lib from './lib';
import settings from './settings';
import tools from './tools';

/** All Hindi strings, keyed by the English source text. */
export const hi: Record<string, string> = { ...lib, ...components, ...app, ...tools, ...edit, ...settings };
