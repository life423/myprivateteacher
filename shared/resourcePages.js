// The page pictures the /resources preview reader shows, made by scripts/make-resource-pages.mjs
// from each free PDF: /resources/pages/<id>-<page>-<width>.webp. Letter pages are 8.5 x 11 in.
export const RESOURCE_PAGE_WIDTHS = [800, 1600];
export const PAGE_RATIO = 11 / 8.5; // height / width

export const pageSrc = (id, page, width) => `/resources/pages/${id}-${page}-${width}.webp`;
export const pageSrcSet = (id, page) => RESOURCE_PAGE_WIDTHS.map((w) => `${pageSrc(id, page, w)} ${w}w`).join(', ');
