// Templates: plain functions from data to HTML strings.
import { layout, redirect } from './layout.js';
import * as pages from './pages.js';

const page = (fn) => (ctx, ...args) => String(layout(ctx, fn(ctx, ...args)));

export const homePage = page(pages.home);
export const articlePage = page(pages.article);
export const indexPage = page(pages.index);
export const livePage = page(pages.live);
export const notFoundPage = page(pages.notFound);
export const redirectPage = (ctx, to) => String(redirect(ctx, to));
